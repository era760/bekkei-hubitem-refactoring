import * as ui from '@minecraft/server-ui';
import * as server from '@minecraft/server';
import { world, system,  Player, CommandPermissionLevel,GameMode,
    EntityComponentTypes,CustomCommandParamType,
    EntityDamageCause,ItemStack, CustomCommandStatus, BlockComponentTypes, SignSide} from "@minecraft/server";
import { ActionFormData, ModalFormData, CustomForm,
    ObservableString,
    ObservableNumber, } from "@minecraft/server-ui";
import { getScore, getMoney,addMoney,checkAndConsumeItems,getItemCount,startCinematicCamera,
    show_smartphone_menu,startWarpCountdown,opensetwarpmenu,
    openSaleConfirmForm,
    execute_gacha_1,execute_gacha_2,execute_gacha_3,show_shop_menu,executeHandItemSale,
    show_buy_menu,consumeQuestItem, giveQuestReward, getActiveQuest,
    setActiveQuest, clearActiveQuest,updateBoardIfNeeded, getBoardQuests, 
    getNextUpdateTime, replaceAcceptedQuest,getPlayerQuests, addPlayerQuest, 
    removePlayerQuest, getPlayerQuestCount, refreshAllBoardQuests,
    getMarketItems, addMarketItem, removeMarketItem,getMarketItemCount, 
    getLocalizedItemName,openMarketMainMenu,openCreateSaleForm, 
    openQuestMainMenu, CASH_CONFIG, depositSpecificCash, withdrawSmartCash,
    setScore,openWithdrawAmountForm,openItemBankMenu,getPlayerStorage,
    addItemToStorage,SHOP_ITEMS, updateItemPriceDirect,teleportRandomly,getPlayerPosKey, WAIT_TIME } from "./utils.js";
    import {} from "./slot.js";
    import { ChestFormData, FurnaceFormData } from './extensions/forms.js';

// 20個のクエストプール
export const QUEST_POOL = {
    "quest_1": { title: "木材の調達", description: "拠点の補修に使う「オークの原木」を5個集めてほしい。", targetId: "minecraft:oak_log", targetAmount: 5, targetText: "オークの原木", rewardId: "minecraft:emerald", rewardAmount: 3, rewardText: "エメラルド 3個" },
    "quest_2": { title: "炭鉱の支援", description: "鍛冶屋の燃料が足りない。「鉄インゴット」を3個届けてくれ。", targetId: "minecraft:iron_ingot", targetAmount: 3, targetText: "鉄インゴット", rewardId: "minecraft:gold_ingot", rewardAmount: 2, rewardText: "金インゴット 2個" },
    "quest_3": { title: "石材の確保", description: "倉庫の土台を作る。「丸石」を32個持ってきてほしい。", targetId: "minecraft:cobblestone", targetAmount: 32, targetText: "丸石", rewardId: "minecraft:coal", rewardAmount: 8, rewardText: "石炭 8個" },
    "quest_4": { title: "食料の備蓄", description: "遠征用の食料が不足している。「パン」を6個頼む。", targetId: "minecraft:bread", targetAmount: 6, targetText: "パン", rewardId: "minecraft:emerald", rewardAmount: 2, rewardText: "エメラルド 2個" },
    "quest_5": { title: "夜道の灯り", description: "村の湧き潰しをしたい。「松明」を16本分けてくれ。", targetId: "minecraft:torch", targetAmount: 16, targetText: "松明", rewardId: "minecraft:iron_ingot", rewardAmount: 1, rewardText: "鉄インゴット 1個" },
    "quest_6": { title: "砂漠の恵み", description: "ガラスを作るための「砂」を20個集めてほしい。", targetId: "minecraft:sand", targetAmount: 20, targetText: "砂", rewardId: "minecraft:emerald", rewardAmount: 1, rewardText: "エメラルド 1個" },
    "quest_7": { title: "製図家の依頼", description: "新しい地図を書きたい。「紙」を10枚届けてくれ。", targetId: "minecraft:paper", targetAmount: 10, targetText: "紙", rewardId: "minecraft:emerald", rewardAmount: 2, rewardText: "エメラルド 2個" },
    "quest_8": { title: "矢の生産", description: "防衛用の矢を作るため「白樺の原木」を8個回収してほしい。", targetId: "minecraft:birch_log", targetAmount: 8, targetText: "白樺の原木", rewardId: "minecraft:flint", rewardAmount: 4, rewardText: "火打ち石 4個" },
    "quest_9": { title: "革製品の修理", description: "防具の修繕に使う「革」を4枚集めて届けてくれ。", targetId: "minecraft:leather", targetAmount: 4, targetText: "革", rewardId: "minecraft:emerald", rewardAmount: 3, rewardText: "エメラルド 3個" },
    "quest_10": { title: "農場の手伝い", description: "種まきの季節だ。「小麦の種」を15個持ってきてほしい。", targetId: "minecraft:wheat_seeds", targetAmount: 15, targetText: "小麦の種", rewardId: "minecraft:bone_meal", rewardAmount: 6, rewardText: "骨粉 6個" },
    "quest_11": { title: "医療の発展", description: "怪我人の治療に使う「大釜」を1個クラフトしてくれ。", targetId: "minecraft:cauldron", targetAmount: 1, targetText: "大釜", rewardId: "minecraft:glistering_melon_slice", rewardAmount: 2, rewardText: "輝くスイカの薄切り 2個" },
    "quest_12": { title: "鉱山の贅沢", description: "ツルハシを補強したい。「ダイヤモンド」を1個譲ってくれ。", targetId: "minecraft:diamond", targetAmount: 1, targetText: "ダイヤモンド", rewardId: "minecraft:emerald", rewardAmount: 12, rewardText: "エメラルド 12個" },
    "quest_13": { title: "羊毛の注文", description: "ベッドの増産に必要な「白色の羊毛」を6個集めてほしい。", targetId: "minecraft:white_wool", targetAmount: 6, targetText: "白色の羊毛", rewardId: "minecraft:shears", rewardAmount: 1, rewardText: "ハサミ 1個" },
    "quest_14": { title: "粘土の収集", description: "レンガの家を建てたい。「粘土玉」を12個届けてくれ。", targetId: "minecraft:clay_ball", targetAmount: 12, targetText: "粘土玉", rewardId: "minecraft:emerald", rewardAmount: 2, rewardText: "エメラルド 2個" },
    "quest_15": { title: "弓兵の強化", description: "弦を張るための「糸」を8本集めて持ってきてほしい。", targetId: "minecraft:string", targetAmount: 8, targetText: "糸", rewardId: "minecraft:arrow", rewardAmount: 16, rewardText: "矢 16本" },
    "quest_16": { title: "甘味の誘惑", description: "子供たちへのご褒美に「砂糖」を5個届けてくれ。", targetId: "minecraft:sugar", targetAmount: 5, targetText: "砂糖", rewardId: "minecraft:cookie", rewardAmount: 4, rewardText: "クッキー 4個" },
    "quest_17": { title: "装飾の赤", description: "絨毯を染めるための「赤色の染料」を6個頼む。", targetId: "minecraft:red_dye", targetAmount: 6, targetText: "赤色の染料", rewardId: "minecraft:emerald", rewardAmount: 1, rewardText: "エメラルド 1個" },
    "quest_18": { title: "高級な床材", description: "床の張替えに使う「滑らかな石」を10個持ってきてほしい。", targetId: "minecraft:smooth_stone", targetAmount: 10, targetText: "滑らかな石", rewardId: "minecraft:iron_ingot", rewardAmount: 3, rewardText: "鉄インゴット 3個" },
    "quest_19": { title: "発破の準備", description: "障害物を吹き飛ばす「火薬」を4個集めてくれ。", targetId: "minecraft:gunpowder", targetAmount: 4, targetText: "火薬", rewardId: "minecraft:emerald", rewardAmount: 4, rewardText: "エメラルド 4個" },
    "quest_20": { title: "未知の結晶", description: "エンチャントの実験に使う「ラピスラズリ」を8個届けてくれ。", targetId: "minecraft:lapis_lazuli", targetAmount: 8, targetText: "ラピスラズリ", rewardId: "minecraft:gold_nugget", rewardAmount: 9, rewardText: "金塊 9個" }
};
//  【設定箇所】ガチャボタンの座標設定
const GACHA_BUTTON_3 = {
    dimension: "overworld",
    x: -6,
    y: 64,
    z: 15
};

const GACHA_BUTTON_2 = {
    dimension: "overworld",
    x: -10,
    y: 64,
    z: 15
};


system.afterEvents.scriptEventReceive.subscribe((event) => {
    const player = event.sourceEntity;
    if (!player || !player.isValid) return;

    //  引数の値をそのままお金に反映するイベント（正の数・負の数 両対応）
    if (event.id === "money:addorremove") {
        const amount = parseInt(event.message);

        if (isNaN(amount)) {
            player.sendMessage("§c正しい値を入力してください。 例: /scriptevent money:addorremove 50");
            return;
        }

        addMoney(player, amount);

        if (amount >= 0) {
            player.sendMessage(`§a所持金を ${amount} ¥ 増やしました。`);
        } else {
            player.sendMessage(`§c所持金を ${Math.abs(amount)} ¥ 減らしました。`);
        }
    }
    //  電子マネー確認
    if (event.id === "money:get") {
        player.sendMessage(`§l§e||| 現在の所持金 |||`);
        player.sendMessage(`§l§e|||電子マネー ${getMoney(player)} ¥|||`);
    }
});


// カスタムコマンド登録 (bank)
server.system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:bank",
        description: "現在のプリぺ金額を表示 - §b構文/bank",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [],
    }, (origin, args) => { // 修正ポイント2: 第2引数「args」を追加（仕様上必須）
        
        // 修正ポイント1: 実行したプレイヤーのEntityから名前(name)を取得する
        const player = origin.sourceEntity; 
        if (!player) return; // コマンドブロック等から実行された場合は除外

        const mcid = player.name; // プレイヤー名を取得

        server.system.runTimeout(() => {
            player.sendMessage(`§l§e||| ${mcid} さんの現在の所持金|||`);
            player.sendMessage(`§l§e|||電子マネー ${getMoney(player)} ¥|||`);
        }, 1);
    });
});

server.system.beforeEvents.startup.subscribe(ev => {
    // ⭕ エラー回避のため、Enum名に「haruneko:」のネームスペースを追加します
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:quest",
        description: "おつかいのコマンド - §b構文/quest",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [],
    }, (origin, arg1) => {  
            server.system.run(() => {
                openQuestMainMenu(origin.sourceEntity)
            })
    });
});

// --- カスタムコマンド登録処理 ---
server.system.beforeEvents.startup.subscribe(ev => {
    const intParamType = server.CustomCommandParamType.Int || server.CustomCommandParamType.Integer;

    ev.customCommandRegistry.registerEnum("haruneko:marketselect", ["open", "sale"]);
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:market",
        description: "おつかいのコマンド - 構文§b/market open§r または §b/market sale <個数> <価格>",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [
            {
                name: "haruneko:marketselect",
                type: server.CustomCommandParamType.Enum
            }
        ],
        // ⭕ 個数（amount）と 価格（price）の2つの引数を順番に受け取れるように拡張
        optionalParameters: [
            {
                name: "amount",
                type: intParamType
            },
            {
                name: "price",
                type: intParamType
            }
        ],
    }, (origin, arg1, arg2, arg3) => {  
        const questselect = arg1;
        const inputAmount = arg2; // 引数から渡ってきた個数
        const inputPrice = arg3;  // 引数から渡ってきた価格

        if (questselect === "open") {
            server.system.run(() => {
                openMarketMainMenu(origin.sourceEntity);
            });
        } else if (questselect === "sale") {
            server.system.run(() => {
                // 確認フォームを呼び出す処理へ（個数と価格を両方渡す）
                openSaleConfirmForm(origin.sourceEntity, inputAmount, inputPrice);
            });
        } else {
            origin.sourceEntity.sendMessage(`§4エラー:引数が正しくありません、openかsaleのみです`);
        }
    });
});


// ---  初期設定：スコアボードの自動準備 ---
world.afterEvents.worldLoad.subscribe(() => {
    //  お金
    if (!server.world.scoreboard.getObjective("player_money")) {
        server.world.scoreboard.addObjective("player_money", "所持金");
    }
    if (!server.world.scoreboard.getObjective("money_view")) {
        server.world.scoreboard.addObjective("money_view", "所持金ランキング");
    }
    if (!server.world.scoreboard.getObjective("play_time")) {
        server.world.scoreboard.addObjective("play_time", "プレイ時間(秒)");
    }
    if (!server.world.scoreboard.getObjective("play_time_view")) {
        server.world.scoreboard.addObjective("play_time_view", "プレイ時間ランキング");
    }
    if (!server.world.scoreboard.getObjective("bump_count")) {
        server.world.scoreboard.addObjective("bump_count", "バンプカウント");
    }
    if (!server.world.scoreboard.getObjective("bump_count_total")) {
        server.world.scoreboard.addObjective("bump_count_total", "バンプカウント回数");
    }
    
    //  自動登録したい職業スコアのリスト [スコアID, 表示名]
    const jobScoreboards = [
        ["minerLevel", "マイナーレベル"],     ["miner_xp", "マイナー経験値"],
        ["hunterLevel", "ハンターレベル"],     ["hunter_xp", "ハンター経験値"],
        ["farmerLevel", "ファーマーレベル"],   ["farmer_xp", "ファーマー経験値"], // 🌟追加
        ["crafterLevel", "クラフターレベル"], ["crafter_xp", "クラフター経験値"], // 🌟追加
        ["first_join", "入ったことがあるか"]
    ];



    // ループを回して、存在しないスコアボードだけを綺麗に自動作成する
    for (const [id, displayName] of jobScoreboards) {
        if (!server.world.scoreboard.getObjective(id)) {
            server.world.scoreboard.addObjective(id, displayName);
        }
    }
});

//  【設定箇所】ガチャボタンの座標設定
const BETA_TRADE_BUTTON1 = {
    dimension: "overworld",
    x: 12,
    y: 64,
    z: 15
};
const BETA_TRADE_BUTTON2 = {
    dimension: "overworld",
    x: 11,
    y: 64,
    z: 15
};
const BETA_TRADE_BUTTON3 = {
    dimension: "overworld",
    x: 10,
    y: 64,
    z: 15
};
// ---  ボタンが押された時の判定イベント ---
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const block = event.block;
    const player = event.player;
    if (!block.typeId.includes("button")) return;

    if (block.location.x === BETA_TRADE_BUTTON1.x &&
        block.location.y === BETA_TRADE_BUTTON1.y &&
        block.location.z === BETA_TRADE_BUTTON1.z &&
        block.dimension.id === `minecraft:${BETA_TRADE_BUTTON1.dimension}`) {
            beta_trade(player,"haruneko:play_coin","minecraft:diamond",12,5)
    }else 
    if (block.location.x === BETA_TRADE_BUTTON2.x &&
        block.location.y === BETA_TRADE_BUTTON2.y &&
        block.location.z === BETA_TRADE_BUTTON2.z &&
        block.dimension.id === `minecraft:${BETA_TRADE_BUTTON2.dimension}`) {
            beta_trade(player,"haruneko:play_coin","minecraft:oak_log",1,2)
    }else 
    if (block.location.x === BETA_TRADE_BUTTON3.x &&
        block.location.y === BETA_TRADE_BUTTON3.y &&
        block.location.z === BETA_TRADE_BUTTON3.z &&
        block.dimension.id === `minecraft:${BETA_TRADE_BUTTON3.dimension}`) {
            beta_trade(player,"haruneko:play_coin","haruneko:compressed_play_coin",9,1)
    }
});
function beta_trade(player, cost, reward, costNo, rewardNo) {
    const inventory = player.getComponent("minecraft:inventory").container;
    
    // 1. 【修正】現在のプレイヤーの「総所持数」をカウントする変数を新しく用意
    let currentOwnedCount = 0;
    for (let i = 0; i < inventory.size; i++) {
        const item = inventory.getItem(i);
        if (item && item.typeId === cost) {
            currentOwnedCount += item.amount; // 純粋な所持数だけを足していく
        }
    }
    
    // 2. 【修正】総所持数が「必要数（costNo）」に満たない場合はエラー
    if (currentOwnedCount < costNo) {
        // アイテム名（ID）の表示を少し分かりやすく整形
        const friendlyCostName = cost.replace("minecraft:", "").replace("haruneko:", "");
        player.sendMessage(`§4§l${friendlyCostName}が足りません！（必要数: ${costNo}個 / 所持数: ${currentOwnedCount}個）`);
        return;
    }
    
    // 3. 【修正】消費する数は、プレイヤーの所持数ではなく「必要数（costNo）」を指定する
    let costToRemove = costNo; 
    for (let i = 0; i < inventory.size; i++) {
        const item = inventory.getItem(i);
        if (item && item.typeId === cost) {
            if (item.amount <= costToRemove) {
                costToRemove -= item.amount;
                inventory.setItem(i, undefined); // アイテムスロットを空にする
            } else {
                item.amount -= costToRemove;
                inventory.setItem(i, item); // 減らした数を再設定
                costToRemove = 0;
            }
        }
        if (costToRemove === 0) break;
    }
    
    // 4. 報酬の付与
    const rewarditem = new ItemStack(reward, rewardNo);
    inventory.addItem(rewarditem);
    
    // 5. 【修正】メッセージに表示する個数も正しく修正
    const cleanCost = cost.replace("minecraft:", "").replace("haruneko:", "");
    const cleanReward = reward.replace("minecraft:", "").replace("haruneko:", "");
    player.sendMessage(`§a[交換完了] ${cleanCost} ${costNo}個 を ${cleanReward} ${rewardNo}個 に交換しました！`);
}




// ---  ボタンが押された時の判定イベント ---
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const block = event.block;
    const player = event.player;
    if (!block.typeId.includes("button")) return;

    if (block.location.x === GACHA_BUTTON_2.x &&
        block.location.y === GACHA_BUTTON_2.y &&
        block.location.z === GACHA_BUTTON_2.z &&
        block.dimension.id === `minecraft:${GACHA_BUTTON_2.dimension}`) {
        
        execute_gacha_2(player);
    }
    
    else if (block.location.x === GACHA_BUTTON_3.x &&
             block.location.y === GACHA_BUTTON_3.y &&
             block.location.z === GACHA_BUTTON_3.z &&
             block.dimension.id === `minecraft:${GACHA_BUTTON_3.dimension}`) {
        
        execute_gacha_3(player);
    }
});

server.system.runInterval(() => {
    // 全員のリストを取得
    const players = server.world.getAllPlayers();
    
    // 1人ずつ順番に取り出して処理する
    for (const player of players) {
        if (!player.isValid) continue; // 離脱したプレイヤーのエラー回避

        if (player.hasTag("job_compressor")) {
            player.runCommand(`recipe give @s haruneko:compressed_diamond_block`);
        }
        else {
            player.runCommand(`recipe take @s haruneko:compressed_diamond_block`);
        }
    }
}, 1);


server.system.beforeEvents.startup.subscribe(ev => {
    ev.itemComponentRegistry.registerCustomComponent("haruneko:frozen_skill", {
        onUse(event) {
            const player = event.source;
            player.sendMessage("スキル発動");
            player.runCommand("execute positioned ~ ~1 ~ run summon haruneko:hyoudan 氷弾うおｗ ^ ^ ^1");
            player.runCommand("tag @n[type=haruneko:hyoudan,name=氷弾うおｗ] add " + player.name + "hyoudan");
        }
    });
});









const cooldowns = new Map();

// 1. 【右クリック時の魔法陣＆3つ同時発射・自動追尾システム】
world.afterEvents.itemUse.subscribe((event) => {
    const player = event.source;
    const itemStack = event.itemStack;

    if (itemStack.typeId === "haruneko:orestaff") {
        const currentTime = system.currentTick;
        const lastUsed = cooldowns.get(player.id) || 0;

        // クールタイム 5秒（100ティック）
        if (currentTime - lastUsed < 100) {
            const remainingSec = Math.ceil((100 - (currentTime - lastUsed)) / 20);
            player.sendMessage(`§c【冷却中】あと ${remainingSec} 秒お待ちください！`);
            return;
        }

        cooldowns.set(player.id, currentTime);

        // 効果音・画面メッセージ
        player.sendMessage("§l§4輝石の魔陣・展開！");
        player.runCommand("playsound random.orb @s ~ ~ ~ 1 0.5");
        player.runCommand("playsound respawn_anchor.charge @s ~ ~ ~ 1 1.5");

        const dimension = player.dimension;

        // 魔法陣演出（アマスタを目印にして回転）
        const particleCount = 8;
        const radius = 2.0;
        const markers = [];

        for (let i = 0; i < particleCount; i++) {
            const angle = (i * (360 / particleCount)) * (Math.PI / 180);
            const spawnPos = {
                x: player.location.x + Math.cos(angle) * radius,
                y: player.location.y + 0.1,
                z: player.location.z + Math.sin(angle) * radius
            };

            const marker = dimension.spawnEntity("minecraft:armor_stand", spawnPos);
            marker.addEffect("invisibility", 40, { showParticles: false });
            markers.push({ entity: marker, baseAngle: angle });
        }

        let tickCount = 0;
        const intervalId = system.runInterval(() => {
            tickCount++;

            let isPlayerValid = false;
            try { isPlayerValid = player.isValid; } catch (e) {}

            if (tickCount > 14 || !isPlayerValid) {
                markers.forEach(m => {
                    try {
                        if (m.entity && m.entity.isValid) {
                            m.entity.remove();
                        }
                    } catch (e) {}
                });
                system.clearRun(intervalId);
                return;
            }

            markers.forEach(m => {
                try {
                    if (!m.entity || !m.entity.isValid) return;

                    const currentAngle = m.baseAngle + (tickCount * 0.3);
                    const currentY = player.location.y + 0.1 + (tickCount * 0.1);
                    const currentRadius = radius * (1 - (tickCount * 0.03));

                    const newPos = {
                        x: player.location.x + Math.cos(currentAngle) * currentRadius,
                        y: currentY,
                        z: player.location.z + Math.sin(currentAngle) * currentRadius
                    };

                    m.entity.teleport(newPos);
                    dimension.spawnParticle("minecraft:blue_flame_particle", newPos);
                    dimension.spawnParticle("minecraft:endrod", newPos);
                } catch (e) {}
            });
        }, 1);

        // 3つ同時発射 ＆ 自動追尾システム
        system.runTimeout(() => {
            let isPlayerValid = false;
            try { isPlayerValid = player.isValid; } catch (e) {}
            if (!isPlayerValid) return;

            player.runCommand("playsound entity.ender_dragon.growl @s ~ ~ ~ 1 1.8");
            player.runCommand("playsound item.trident.thunder @s ~ ~ ~ 0.5 2");

            const headLoc = player.getHeadLocation();
            const viewDir = player.getViewDirection();

            const bullets = [];
            const anglesOffset = [-0.3, 0, 0.3];

            for (let i = 0; i < 3; i++) {
                const angleOffset = anglesOffset[i];
                const cos = Math.cos(angleOffset);
                const sin = Math.sin(angleOffset);
                
                const dirX = viewDir.x * cos - viewDir.z * sin;
                const dirZ = viewDir.x * sin + viewDir.z * cos;

                bullets.push({
                    pos: { x: headLoc.x, y: headLoc.y, z: headLoc.z },
                    dir: { x: dirX, y: viewDir.y, z: dirZ },
                    life: 0
                });
            }

            const intervalWrapper = {};

            intervalWrapper.id = system.runInterval(() => {
                let activeBullets = 0;
                let isPlayerValid = false;
                try { isPlayerValid = player.isValid; } catch (e) {}

                for (const bullet of bullets) {
                    bullet.life++;
                    if (bullet.life > 30 || !isPlayerValid) continue;

                    activeBullets++;

                    const nearbyEntities = dimension.getEntities({
                        location: bullet.pos,
                        maxDistance: 8.0,
                        excludeFamilies: ["inanimate"]
                    });

                    let target = null;
                    let minDist = 999;

                    for (const entity of nearbyEntities) {
                        if (entity.id === player.id) continue;
                        
                        let isTargetValid = false;
                        try { isTargetValid = entity.isValid; } catch (e) {}
                        if (!isTargetValid) continue;

                        // "hub" タグを持っているエンティティは追尾対象から除外
                        try {
                            if (entity.hasTag("hub")) continue;
                        } catch (e) {}

                        const dx = entity.location.x - bullet.pos.x;
                        const dy = entity.location.y - bullet.pos.y;
                        const dz = entity.location.z - bullet.pos.z;
                        const dist = Math.sqrt(dx*dx + dy*dy + dz*dz);

                        if (dist < minDist) {
                            minDist = dist;
                            target = entity;
                        }
                    }

                    if (target) {
                        let isTargetValid = false;
                        try { isTargetValid = target.isValid; } catch (e) {}

                        if (isTargetValid) {
                            const targetLoc = target.location;
                            const toTargetX = targetLoc.x - bullet.pos.x;
                            const toTargetY = (targetLoc.y + 1.0) - bullet.pos.y;
                            const toTargetZ = targetLoc.z - bullet.pos.z;
                            const len = Math.sqrt(toTargetX*toTargetX + toTargetY*toTargetY + toTargetZ*toTargetZ);

                            if (len > 0) {
                                const homingStrength = 0.25;
                                bullet.dir.x += (toTargetX / len) * homingStrength;
                                bullet.dir.y += (toTargetY / len) * homingStrength;
                                bullet.dir.z += (toTargetZ / len) * homingStrength;

                                const currentLen = Math.sqrt(bullet.dir.x*bullet.dir.x + bullet.dir.y*bullet.dir.y + bullet.dir.z*bullet.dir.z);
                                if (currentLen > 0) {
                                    bullet.dir.x /= currentLen;
                                    bullet.dir.y /= currentLen;
                                    bullet.dir.z /= currentLen;
                                }
                            }
                        }
                    }

                    const speed = 1.2;
                    bullet.pos.x += bullet.dir.x * speed;
                    bullet.pos.y += bullet.dir.y * speed;
                    bullet.pos.z += bullet.dir.z * speed;

                    dimension.spawnParticle("minecraft:blue_flame_particle", bullet.pos);
                    dimension.spawnParticle("minecraft:endrod", bullet.pos);

                    const hitEntities = dimension.getEntities({
                        location: bullet.pos,
                        maxDistance: 1.5,
                        excludeFamilies: ["inanimate"]
                    });

                    for (const hit of hitEntities) {
                        // 【変更】プレイヤー自身にはダメージを与えない
                        if (hit.id === player.id) continue;

                        let isHitValid = false;
                        try { isHitValid = hit.isValid; } catch (e) {}

                        if (isHitValid) {
                            // 【追加】"hub" タグを持つエンティティにはダメージを与えない
                            let hasHubTag = false;
                            try {
                                hasHubTag = hit.hasTag("hub");
                            } catch (e) {}

                            if (!hasHubTag) {
                                try {
                                    hit.applyDamage(100, {
                                        cause: "magic",
                                        damagingEntity: player
                                    });
                                    hit.runCommand("effect @s slowness 4 1 true");
                                } catch (e) {}
                            }
                        }
                        
                        dimension.spawnParticle("minecraft:dragon_death_explosion_emitter", bullet.pos);
                        bullet.life = 999;
                    }
                }

                if (activeBullets === 0 && intervalWrapper.id !== undefined) {
                    system.clearRun(intervalWrapper.id);
                }
            }, 1);

        }, 12);
    }
});
// 2. 【左クリック（攻撃）時の追加効果：相手の移動速度低下】
world.afterEvents.entityHurt.subscribe((event) => {
    const damageSource = event.damageSource;
    const target = event.hurtEntity;

    if (damageSource.damagingEntity && damageSource.damagingEntity.typeId === "minecraft:player") {
        const player = damageSource.damagingEntity;
        const inventory = player.getComponent("inventory");
        
        if (inventory && inventory.container) {
            const mainhand = inventory.container.getItem(player.selectedSlotIndex);

            // メインハンドに鉱石杖を持っているときだけ発動
            if (mainhand && mainhand.typeId === "haruneko:orestaff") {
                let isTargetValid = false;
                try { isTargetValid = target.isValid; } catch (e) {}

                if (isTargetValid) {
                    try {
                        target.runCommand("effect @s slowness 3 1 true");
                    } catch (e) {}
                }
            }
        }
    }
});

// 3. 【常時ループ：鉱石杖を持っているときだけクールタイムをアクションバーに表示】
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        try {
            const inventory = player.getComponent("inventory");
            if (!inventory || !inventory.container) continue;

            const mainhand = inventory.container.getItem(player.selectedSlotIndex);

            if (mainhand && mainhand.typeId === "haruneko:orestaff") {
                const currentTime = system.currentTick;
                const lastUsed = cooldowns.get(player.id) / 1 || 0; // 軽微な記述整理
                const diff = currentTime - lastUsed;

                if (diff < 100) {
                    const remainingSec = Math.ceil((100 - diff) / 20);
                    player.onScreenDisplay.setActionBar(`§cクールタイム: §eあと ${remainingSec} 秒`);
                } else {
                    player.onScreenDisplay.setActionBar(`§a§l[ 鉱石杖: 使用可能 ]`);
                }
            }
        } catch (e) {}
    }
}, 5);










// 近接攻撃時の追加効果判定
world.afterEvents.entityHitEntity.subscribe((event) => {
    const attacker = event.damagingEntity;
    const target = event.hitEntity;

    if (!attacker || attacker.typeId !== "minecraft:player") return;

    const inventory = attacker.getComponent("minecraft:inventory");
    const selectedItem = inventory.container.getItem(attacker.selectedSlotIndex);

    if (!selectedItem || selectedItem.typeId !== "haruneko:destructionseismic_sword") return;

    let damage = 2;
    let radius = 2;
    const strength = attacker.getEffect("minecraft:strength");

    if (strength) {
        const level = strength.amplifier + 0.1;
        damage += level * 3;
        radius += level;
    }

    const nearbyEntities = attacker.dimension.getEntities({
        location: target.location,
        maxDistance: radius
    });

    for (const entity of nearbyEntities) {
        if (entity.id === attacker.id) continue;
        if (entity.id === target.id) continue;
        if (entity.typeId === "minecraft:player") continue;
        if (entity.typeId === "minecraft:item") continue;

        entity.applyDamage(damage);
    }
});

// 言語切り替え用のチャットコマンド
world.afterEvents.chatSend.subscribe((event) => {
    const player = event.sender;
    if (event.message === "!lang en") {
        player.addTag("lang_en");
        player.sendMessage("§aLanguage switched to English!");
    } else if (event.message === "!lang ja") {
        player.removeTag("lang_en");
        player.sendMessage("§a言語を日本語に切り替えました！");
    }
});

// 多言語対応のアイテムリスト
const LORE_ITEMS = [
    { 
        id: "haruneko:frozen_rod", 
        lore: {
            "ja_JP": ["§4伝説の杖", "§9凍りついたのは大地か、心か", "その答えは杖のみが知る"],
            "en_US": ["§4Legendary Staff", "§9Did the earth freeze, or the heart?", "Only the staff knows the answer."]
        }
    },
    { 
        id: "haruneko:fire_rod", 
        lore: {
            "ja_JP": ["§4伝説の杖", "§9天より落ちし炎を宿す霊杖", "振るえば、紅蓮の波が地を覆う"],
            "en_US": ["§4Legendary Staff", "§9Spirit staff harboring heavenly flames", "Swing it to engulf the land in crimson waves."]
        }
    },
    { 
        id: "haruneko:summergacha_ticket", 
        lore: {
            "ja_JP": ["§d夏のガチャを回せるガチャチケット", "夏イベ終わったら価値が上がる？"],
            "en_US": ["§dSummer Gacha Ticket", "Will its value rise after the summer event ends?"]
        }
    },
    { 
        id: "haruneko:gacha_ticket", 
        lore: {
            "ja_JP": ["§9ガチャを回せるガチャチケット", "どんなガチャでも回せる"],
            "en_US": ["§9Gacha Ticket", "Can be used on any gacha machine."]
        }
    },
    { 
        id: "haruneko:messhintou", 
        lore: {
            "ja_JP": ["§4伝説の刀", "§9かつて大地を断ち割ったとされる妖刀", "振るう者の力に応じて震域を拡げる"],
            "en_US": ["§4Legendary Katana", "§9A cursed blade said to have once split the earth", "Expands its seismic domain based on the wielder's power."]
        }
    },
    { 
        id: "haruneko:halloween_scythe", 
        lore: {
            "ja_JP": [
                "§6§l【深淵の骸鎌】ハロウィンサイス",
                "§9永劫なる深淵より認められし§7§l《闇の世界の覇者》§r§9へと、",
                "§6宿命の王ハロウィンキング§9より下されし§6§l『万聖節の王権』§r",
                "§dこの絶望の刃を握りし者こそが、混沌の戦場を統べる唯一無二の王也――。",
                "§4刃に埋め込まれし「生贄の魂」は、自律型怪異『パンプキン』へと変貌を遂げている。",
                "§e《常時発動》幽幻の傀儡（パンプキンダミー）：主の影より現れし肉体の盾、あるいは狂気の眷属が従う。",
                "§c《右クリック》常闇の処刑人（ハロウィンハンター）：二大冥王の神威を宿し、二十五宇宙（25マス）圏内の標的へ瞬刻の跳躍。無防備な首筋を断頭し、確定即死（デス・ディメンション）をもたらす。",
                "§a《左クリック》宵闇の暗殺者（ハロウィンアサシン）：死の暴嵐を纏い、視線の先へと超高速突進。進路上のあらゆる生命を切り刻む刹那の刃。"
            ],
            "en_US": [
                "§6§l[Abyssal Scythe] Halloween Scythe",
                "§9Bestowed by the destined King, the §6Halloween King§9, to the §7§l<Lord of the Dark World>§r§9 recognized by the eternal abyss,",
                "§6§l'The Sovereignty of Allhallowtide'§r",
                "§dHe who grasps this blade of despair is the one true king to rule the chaotic battlefield--.",
                "§4The 'Sacrificial Soul' embedded in the blade has transformed into an autonomous specter 'Pumpkin'.",
                "§e<Passive> Phantasmal Puppet (Pumpkin Dummy): A physical shield rising from the master's shadow.",
                "§c<Right Click> Executioner of Everlasting Darkness: Grants instant death within 25 blocks.",
                "§a<Left Click> Assassin of the Gloom: A high-speed dash slicing through all life in its path."
            ]
        } 
    },
    {
        id: "haruneko:momiji_ougi", 
        lore: {
            "ja_JP": [
                "§6§l【万秋の神扇】もみじの扇",
                "§9霊峰の古木より百年に一度だけ舞い落ちると伝承されし奇跡の神扇。",
                "§dこの扇を手にする者は、森羅万象の秋を統べる《紅葉の王》へと即位する――。",
                "§4掌に宿る王権は、一振りの風で戦場を鮮やかな血色の落葉で埋め尽くす。",
                "§c§l《右クリック》紅葉の導き（もみじロード）：主の歩みに従い、天より大いなる紅葉の雨を降らせる神術。",
                "§4※代償として、発動中は術者の精神が侵され、移動速度が著しく低下（鈍化）する。",
                "§a§l《左クリック》千楓連斬（かえでラッシュ）：刹那の刃が標的に肉薄した瞬間、猛り狂う落葉の追撃が二度奔る。"
            ],
            "en_US": [
                "§6§l[Divine Fan of Autumn] Maple Fan",
                "§9A miraculous divine fan said to flutter down from the ancient trees of the sacred peak once every century.",
                "§dHe who holds this fan ascends as the <King of Autumn> ruling all creation--.",
                "§4The sovereignty in the palm fills the battlefield with vivid crimson fallen leaves with a single wave of wind.",
                "§c<Right Click> Guidance of Momiji: Summons a great rain of autumn leaves from the heavens.",
                "§4*Sacrifice: The wielder's mind is afflicted, significantly reducing movement speed while active.",
                "§a<Left Click> Thousand Maple Rush: Unleashes a furious flurry of fallen leaves upon closing in."
            ]
        }
    },
    {
        id: "haruneko:orestaff", 
        lore: {
            "ja_JP": [
                "§l§4鉱§1石§b杖",
                "§9大地の奥深くに眠る無数の鉱石と魔力が融合し誕生せし神秘の宝杖。",
                "§d握りし者へ秘められた大地の脈動を与え、万物を惹きつける《輝石の支配者》とならん――。",
                "§4ダイヤモンド・レッドストーン・ラピスラズリ・鉄の結晶が眩い輝きを放っている。",
                "§c§l《右クリック》輝石の弾丸（オーア・バースト）：触媒を消費することなく、秘められた脈動の塊を放ち遠方の敵を穿つ。",
                "§a§l《左クリック》重力圧殺（グラビティ・スロー）：打撃を与えた相手に激甚なる大地の重圧を掛け、移動速度を著しく低下させる。"
            ],
            "en_US": [
                "§l§4Ore §1Staff",
                "§9A mystical treasure staff born from the fusion of countless ores and magic sleeping deep within the earth.",
                "§dGrants the hidden pulse of the earth to its wielder, making them the <Ruler of Bright Stones>--.",
                "§4Diamond, redstone, lapis lazuli, and iron crystals radiate a dazzling brilliance.",
                "§c<Right Click> Ore Burst: Fires a condensed pulse of earth to pierce distant enemies without consuming catalysts.",
                "§a<Left Click> Gravity Throw: Inflicts heavy earth pressure on the target, significantly lowering movement speed."
            ]
        },
    },
    { 
        id: "haruneko:suishou", 
        lore: {
            "ja_JP": ["§7本当は二酸化ケイ素が結晶してできた鉱物の総称", "地底で最も身近に輝く透明な結晶"],
            "en_US": ["§7A general term for minerals formed by crystallized silicon dioxide.", "The most common transparent crystal shining underground."]
        }
    },
    { 
        id: "haruneko:hotarustone", 
        lore: {
            "ja_JP": ["§7加熱するとバチバチとはじけて発光することが名前の由来", "暗闇の中で淡く幻想的な光を放つ"],
            "en_US": ["§7Named for crackling and glowing brightly when heated.", "Emits a faint, mystical light in the darkness."]
        }
    },
    { 
        id: "haruneko:ganetto", 
        lore: {
            "ja_JP": ["§7赤色のイメージが強い宝石だが、青色以外の全色が存在している", "深紅の輝きを秘めた実りの石"],
            "en_US": ["§7Known for its deep red hue, yet it exists in every color except blue.", "A stone of fruition hiding a crimson brilliance."]
        }
    },
    { 
        id: "haruneko:topazu", 
        lore: {
            "ja_JP": ["§7昔はペリドットと勘違いされていた", "太陽の温もりを閉じ込めた黄金の宝石"],
            "en_US": ["§7Often mistaken for peridot in ancient times.", "A golden gemstone trapping the warmth of the sun."]
        }
    },
    { 
        id: "haruneko:akuamarin", 
        lore: {
            "ja_JP": ["§7ヨーロッパの船乗りたちがお守りとして身に着けていた石", "穏やかな海を映し出したような澄んだ青"],
            "en_US": ["§7Worn as a protective talisman by European sailors.", "A clear blue reflecting the calm, open sea."]
        }
    },
    { 
        id: "haruneko:superdiamond", 
        lore: {
            "ja_JP": ["§7マイクラに存在するダイヤとは性質が違うらしい", "通常のものより遥かに純度の高い特別な結晶"],
            "en_US": ["§7Said to possess different properties from ordinary Minecraft diamonds.", "A special crystal of far higher purity."]
        }
    },
    { 
        id: "haruneko:safaia", 
        lore: {
            "ja_JP": ["§7サファイアとルビーは色が違うだけらしい", "夜空の深淵を思わせる気高き蒼"],
            "en_US": ["§7Sapphire and ruby are essentially the exact same mineral, differing only in color.", "A noble azure reminiscent of the deep night sky."]
        }
    },
    { 
        id: "haruneko:rubi", 
        lore: {
            "ja_JP": ["§7ルビーとサファイアは色が違うだけらしい", "燃え盛る炎のように情熱的な真紅の輝き"],
            "en_US": ["§7Ruby and sapphire are essentially the exact same mineral, differing only in color.", "A passionate crimson brilliance like a blazing flame."]
        }
    },
    { 
        id: "haruneko:reddiamond", 
        lore: {
            "ja_JP": ["§d全カラーダイヤモンドの中で最も希少とされる「幻の宝石」", "目にした者すら稀な奇跡の結晶"],
            "en_US": ["§dThe 'Phantom Gemstone', rarest of all colored diamonds.", "A miraculous crystal seldom seen by human eyes."]
        }
    },
    { 
        id: "haruneko:tyotwu", 
        lore: {
            "ja_JP": ["§e本当に存在する世界に一つしかない宝石", "この世界でも極めて稀にしか姿を現さない"],
            "en_US": ["§eA real-world gemstone of which only a single specimen exists.", "Appears only under the rarest circumstances in this world."]
        }
    },
    { 
        id: "haruneko:sagestone", 
        lore: {
            "ja_JP": ["§5人間に不老不死の永遠の生命を与える伝説の石", "§cこの石を発掘した場合は運営に連絡してください"],
            "en_US": ["§5A legendary stone that grants eternal life and immortality.", "§cIf you excavate this stone, please contact the admins."]
        }
    }
];

system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        const inv = player.getComponent("inventory")?.container;
        if (!inv) continue;

        const lang = player.hasTag("lang_en") ? "en_US" : "ja_JP";

        for (let i = 0; i < inv.size; i++) {
            const item = inv.getItem(i);
            if (!item) continue;

            const config = LORE_ITEMS.find(c => c.id === item.typeId);
            if (!config) continue;

            const targetLore = config.lore[lang];
            const currentLore = item.getLore();

            if (!currentLore || currentLore.length === 0 || !currentLore.includes(targetLore[0])) {
                item.setLore(targetLore);
                inv.setItem(i, item);
            }
        }
    }
}, 20);

system.run(() => {
    const dimension = world.getDimension("overworld");
    system.runInterval(() => {
        dimension.runCommand(`function "dungeon 1200tick"`);
    }, 1200);
});

world.afterEvents.entityHitEntity.subscribe((event) => {
    const player = event.damagingEntity;
    const target = event.hitEntity;

    if (player.typeId !== "minecraft:player") return;

    if (target.typeId === "haruneko:tool_trade_entity") {
        if (typeof show_form23 === "function") show_form23(player);
    }
});


// ====================================================================
//  ⛏️ 【完全修正版】マイナー固有能力（一律1/100抽選・自動スタック対応版）
// ====================================================================

server.world.afterEvents.playerBreakBlock.subscribe(ev => {
    const player = ev.player;
    if (!player || !player.isValid || !player.hasTag("job_miner")) return;

    const brokenBlock = ev.brokenBlockPermutation;
    const blockId = brokenBlock.type.id;
    const dimension = player.dimension;
    const centerPos = { x: ev.block.location.x + 0.5, y: ev.block.location.y + 0.5, z: ev.block.location.z + 0.5 };

    const equippable = player.getComponent("minecraft:equippable");
    const mainHandItem = equippable?.getEquipment("Mainhand");
    if (mainHandItem?.getComponent("minecraft:enchantments")?.enchantmentList.hasEnchantment("silk_touch")) return;

    const minerXpObjective = server.world.scoreboard.getObjective("miner_xp");
    const totalMinerXp = minerXpObjective ? (minerXpObjective.getScore(player) ?? 0) : 0;
    
    let oldLevel = 1;
    let tempXpForOld = totalMinerXp;
    while (true) {
        let reqXp = Math.floor((oldLevel * oldLevel * 0.5) + 10);
        if (tempXpForOld >= reqXp) {
            tempXpForOld -= reqXp;
            oldLevel++;
        } else {
            break;
        }
    }

    if (blockId === "minecraft:stone") {
        if (minerXpObjective) {
            minerXpObjective.addScore(player, 1);
        }

        const newTotalXp = minerXpObjective ? (minerXpObjective.getScore(player) ?? 0) : 0;
        let currentLevel = 1; 
        let tempMinerXp = newTotalXp; 
        let reqMinerXpForNext = 10;
        
        while (true) {
            reqMinerXpForNext = Math.floor((currentLevel * currentLevel * 0.5) + 10);
            if (tempMinerXp >= reqMinerXpForNext) {
                tempMinerXp -= reqMinerXpForNext;
                currentLevel++;
            } else {
                break;
            }
        }

        if (currentLevel > oldLevel) {
            player.sendMessage(`§6[ギルド通知] §🎉採掘レベルが §eLv.${currentLevel}§a に上がりました！`);
            player.playSound("random.levelup", { volume: 1.0, pitch: 1.6 });
        } else {
            player.onScreenDisplay.setActionBar(`§6⛏️ マイナー Lv.${currentLevel}  §f[ §e${tempMinerXp} §7/ §a${reqMinerXpForNext} XP §f]`);
        }

        // 🌟 レベルに関係なく一律 1/100 (1% = 0.01) で宝石抽選が発動！
        if (Math.random() < 0.01) { 
            let selectedConfig = null;
            let gemName = "";

            // 🔴 ① 【最上位・賢者の石】Lv.100以上かつ超低確率
            if (currentLevel >= 100 && Math.random() < 0.0002) {
                selectedConfig = LORE_ITEMS.find(c => c.id === "haruneko:sagestone");
                gemName = "賢者の石";
            } 
            // 🟠 ② 【超激レア・チョートゥー】Lv.90以上かつ低確率
            else if (currentLevel >= 90 && Math.random() < 0.001) {
                selectedConfig = LORE_ITEMS.find(c => c.id === "haruneko:tyotwu");
                gemName = "チョートゥー";
            } 
            // 💎 ③ 通常ガチャ枠（水晶を多めにしつつ、レベルに応じて解放）
            else {
                let availableGemIds = [
                    "haruneko:suishou", "haruneko:suishou", "haruneko:suishou", "haruneko:suishou", "haruneko:suishou"
                ];

                if (currentLevel >= 10) {
                    availableGemIds.push("haruneko:hotarustone", "haruneko:hotarustone");
                }
                if (currentLevel >= 20) availableGemIds.push("haruneko:ganetto");
                if (currentLevel >= 30) availableGemIds.push("haruneko:topazu");
                if (currentLevel >= 40) availableGemIds.push("haruneko:akuamarin");
                if (currentLevel >= 50) availableGemIds.push("haruneko:superdiamond");
                if (currentLevel >= 60) availableGemIds.push("haruneko:safaia");
                if (currentLevel >= 70) availableGemIds.push("haruneko:rubi");
                if (currentLevel >= 80) availableGemIds.push("haruneko:reddiamond");

                const randIndex = Math.floor(Math.pow(Math.random(), 2.2) * availableGemIds.length);
                const chosenId = availableGemIds[Math.min(randIndex, availableGemIds.length - 1)];
                
                selectedConfig = LORE_ITEMS.find(c => c.id === chosenId);
                
                const nameMap = {
                    "haruneko:suishou": "水晶", "haruneko:hotarustone": "蛍石",
                    "haruneko:ganetto": "ガーネット", "haruneko:topazu": "トパーズ",
                    "haruneko:akuamarin": "アクアマリン", "haruneko:superdiamond": "ダイヤモンド",
                    "haruneko:safaia": "サファイア", "haruneko:rubi": "ルビー",
                    "haruneko:reddiamond": "レッドダイヤモンド"
                };
                gemName = nameMap[chosenId] || "宝石";
            }

            if (selectedConfig) {
                const gemItem = new server.ItemStack(selectedConfig.id, 1);
                const activeLang = player.hasTag("lang_en") ? "en_US" : "ja_JP";
                if (selectedConfig.lore && selectedConfig.lore[activeLang]) {
                    gemItem.setLore(selectedConfig.lore[activeLang]);
                }
                dimension.spawnItem(gemItem, centerPos);
                
                player.sendMessage(`§b【マイナー能力】地層の奥底から §e${gemName} §bを発見した！`);
                player.playSound("random.levelup", { volume: 0.6, pitch: 1.4 });

                if (selectedConfig.id === "haruneko:tyotwu") {
                    server.world.sendMessage(`§c§l【速報】§e${player.name} §cが世界に一つだけの激レア宝石 §4【チョートゥー】 §cを発掘しました！`);
                } else if (selectedConfig.id === "haruneko:sagestone") {
                    server.world.sendMessage(`§5§l【???】§8地底深くに眠る禁忌の波動が感知されました...`);
                    player.sendMessage(`§4【警告】この石を発掘した場合は速やかに運営に連絡してください。`);
                }
            }

            // 🪨 1チック後に今出た丸石だけを1個消す
            server.system.runTimeout(() => {
                if (!dimension) return;
                const nearItems = dimension.getEntities({
                    location: centerPos,
                    maxDistance: 1.3,
                    type: "minecraft:item"
                });

                for (const entity of nearItems) {
                    const itemComp = entity.getComponent("minecraft:item");
                    if (itemComp) {
                        const typeId = itemComp.itemStack.typeId;
                        if (typeId === "minecraft:cobblestone" || typeId === "minecraft:stone") {
                            entity.kill(); 
                            break; 
                        }
                    }
                }
            }, 1);
        }
    }
    // ================================================================
    //  処理B: 【各種鉱石】を掘った時
    // ================================================================
    else if (blockId.includes("_ore") || blockId === "minecraft:nether_gold_ore" || blockId === "minecraft:quartz_ore") {
        let bonusAmount = 1; 
        if (oldLevel >= 1000) bonusAmount = Math.floor(Math.random() * (64 - 50 + 1)) + 50; 
        else if (oldLevel >= 500) bonusAmount = Math.floor(Math.random() * (40 - 20 + 1)) + 20; 
        else if (oldLevel >= 100) bonusAmount = Math.floor(Math.random() * (15 - 5 + 1)) + 5; 
        else if (oldLevel >= 50) bonusAmount = Math.floor(Math.random() * (5 - 2 + 1)) + 2; 
        else if (oldLevel >= 30) bonusAmount = Math.floor(Math.random() * (3 - 1 + 1)) + 1; 
        else if (oldLevel >= 15) bonusAmount = Math.floor(Math.random() * (2 - 1 + 1)) + 1; 

        let baseChance = 0.05 + (oldLevel * 0.005);
        let randomChanceModifier = (Math.random() * 0.2) - 0.1; 
        let activationChance = Math.max(0.01, Math.min(1.0, baseChance + randomChanceModifier));
        if (oldLevel >= 1000) activationChance = 1.0; 

        if (Math.random() < activationChance) {
            let targetRewardId = "minecraft:coal"; 
            if (blockId.includes("diamond_ore")) targetRewardId = "minecraft:diamond";
            else if (blockId.includes("iron_ore")) targetRewardId = "minecraft:raw_iron";
            else if (blockId.includes("gold_ore")) targetRewardId = "minecraft:raw_gold";
            else if (blockId.includes("emerald_ore")) targetRewardId = "minecraft:emerald";
            else if (blockId.includes("lapis_ore")) targetRewardId = "minecraft:lapis_lazuli";
            else if (blockId.includes("copper_ore")) targetRewardId = "minecraft:raw_copper";
            else if (blockId.includes("redstone_ore")) targetRewardId = "minecraft:redstone";
            else if (blockId === "minecraft:quartz_ore") targetRewardId = "minecraft:quartz";
            else if (blockId === "minecraft:nether_gold_ore") targetRewardId = "minecraft:gold_nugget";

            const playerInventory = player.getComponent("minecraft:inventory")?.container;
            if (playerInventory) {
                try {
                    const bonusItemStack = new server.ItemStack(targetRewardId, bonusAmount);
                    playerInventory.addItem(bonusItemStack); 
                    player.sendMessage(`§6【採掘幸運】§e技巧発動！カバンに直接 §c+${bonusAmount}個 §eの資源が追加支給されました！`);
                    player.playSound("random.pop", { volume: 0.4, pitch: 1.3 });
                } catch (e) {
                    player.runCommand(`give @s ${targetRewardId} ${bonusAmount}`);
                }
            }
        }
    }
});




// ---  右クリック（長押し）でスマホ起動 ---
server.world.afterEvents.itemUse.subscribe(ev => {
    if (ev.itemStack.typeId === "haruneko:smartphone") {
        show_smartphone_menu(ev.source);
    }
});

// --- スクリプトイベントの受け取り ---
system.afterEvents.scriptEventReceive.subscribe((event) => {
    
    // ==========================================
    // 【既存】マーケットシステム関連のコマンド
    // ==========================================
    if (event.id === "market:menu") {
        const player = event.sourceEntity;
        if (!player || player.typeId !== "minecraft:player") return;
        openMarketMainMenu(player);
        return;
    }

    if (event.id === "market:testbuy") {
        const admin = event.sourceEntity;
        if (!admin || admin.typeId !== "minecraft:player") return;

        const items = getMarketItems();
        const itemKeys = Object.keys(items);

        if (itemKeys.length === 0) {
            admin.sendMessage("§c[テストエラー] マーケットに商品が1つも出品されていません。");
            return;
        }

        const targetId = itemKeys[0];
        const marketItem = items[targetId];

        const allPlayers = world.getAllPlayers();
        const sellerPlayer = allPlayers.find(p => p.name === marketItem.seller);

        if (sellerPlayer) {
            addMoney(sellerPlayer, marketItem.price);
            sellerPlayer.sendMessage(`§e[マイカラン通販] あなたの出品した「${marketItem.displayName}」が、§bダミー§eに購入されました！`);
            sellerPlayer.sendMessage(`§a 売上金として §6${marketItem.price}円§a が口座に直接振り込まれました！ (現在高: ${getMoney(sellerPlayer)}円)`);
            sellerPlayer.playSound("random.levelup");
        } else {
            const sellerSavedMoney = world.getDynamicProperty(`uncollected_sales_${marketItem.seller}`) || 0;
            world.setDynamicProperty(`uncollected_sales_${marketItem.seller}`, sellerSavedMoney + marketItem.price);
        }

        removeMarketItem(targetId);
        admin.sendMessage(`§a[デバッグ成功] お金ベースの1人テスト購入処理が完了しました！`);
        return; // 【重要】returnを確実に入れて処理を区切る
    }

    if (event.id === "market:testsell") {
        const admin = event.sourceEntity;
        if (!admin || admin.typeId !== "minecraft:player") return;

        const dummySeller = "DummyMerchant";
        const testItemTypeId = "minecraft:diamond";
        const testAmount = 3;
        const testDisplayName = "ダイヤモンド";
        const testPrice = 150;

        addMarketItem(dummySeller, testItemTypeId, testAmount, testDisplayName, testPrice);

        admin.sendMessage(`§e[デバッグ成功] ダミーの商人「${dummySeller}」が「${testDisplayName} × ${testAmount}個」を §6${testPrice}円§e で出品しました！`);
        admin.sendMessage(`§7※ /scriptevent market:menu を開いて、購入者側のテストを行ってください。`);
        admin.playSound("random.levelup");
        return;
    }


    // ==========================================
    // 【修正】おつかいシステム関連のテストコマンド
    // ==========================================

    // ① ダミーのおつかいを出品するコマンド
    if (event.id === "quest:testsell") {
        const admin = event.sourceEntity;
        if (!admin || admin.typeId !== "minecraft:player") return;

        const dummyCreator = "DummyVillager";
        const testQuestId = `p_quest_test_${Date.now()}`;

        const dummyQuestData = {
            id: testQuestId,
            creator: dummyCreator,
            title: "§dサクラの緊急依頼！ダイヤ求む",
            description: "テスト用の依頼です。ダイヤを持ってきてくれたらエメラルドをあげます！",
            targetId: "minecraft:diamond",
            targetText: "ダイヤモンド",
            targetAmount: 3,
            rewardId: "minecraft:emerald",
            rewardText: "エメラルド",
            rewardAmount: 5
        };

        try {
            const pQuests = getPlayerQuests();
            pQuests[testQuestId] = dummyQuestData;
            
            // 【前回の修正】セーブ関数を安全に呼び出す
            if (typeof savePlayerQuests === "function") {
                savePlayerQuests(pQuests);
            } else if (typeof setPlayerQuests === "function") {
                setPlayerQuests(pQuests);
            } else {
                // 関数がない場合はDynamicPropertiesへ直接保存を試みる
                world.setDynamicProperty("player_quests", JSON.stringify(pQuests));
            }
            
            admin.sendMessage(`§e[おつかいテスト] ダミーの「${dummyCreator}」が依頼を出品しました！`);
            admin.sendMessage(`§7求: ダイヤモンド × 3  報: エメラルド × 5`);
            try { admin.runCommand(`playsound random.levelup @s`); } catch(e) {}
        } catch(e) {
            admin.sendMessage(`§c[テストエラー] 依頼のデータ追加に失敗しました: ${e}`);
        }
        return;
    }

    // ② 【最重要修正】独立させて確実に実行できるようにした保管庫テストコマンド
    if (event.id === "quest:testdelivery") {
        const admin = event.sourceEntity;
        if (!admin || admin.typeId !== "minecraft:player") return;

        try {
            // 保管庫追加関数を直接呼び出す（関数名が合っているか確認してください）
            addItemToStorage(admin.name, "minecraft:iron_ingot", 10);
            
            admin.sendMessage(`§a[おつかいテスト] あなたの保管庫に「鉄インゴット × 10個」を強制配送しました！`);
            admin.sendMessage(`§7掲示板メニューの「おつかい成果物の受け取り箱」を開いて、引き出せるか確認してください。`);
            try { admin.runCommand(`playsound random.levelup @s`); } catch(e) {}
        } catch(e) {
            admin.sendMessage(`§c[テストエラー] 保管庫への追加に失敗しました: ${e}`);
        }
        return;
    }
});


// --- オフライン売上のログイン時自動振込 ---
world.afterEvents.playerSpawn.subscribe((event) => {
    if (!event.initialSpawn) return;
    
    const player = event.player;
    const uncollected = world.getDynamicProperty(`uncollected_sales_${player.name}`) || 0;

    if (uncollected > 0) {
        system.runTimeout(() => {
            addMoney(player, uncollected);
            player.sendMessage(`§e[通販通知] あなたが不在の間に商品が売れました！\n売上金として §6${uncollected}円§e があなたの口座に直接振り込まれました！ (現在高: ${getMoney(player)}円)`);
            player.playSound("random.levelup");
            world.setDynamicProperty(`uncollected_sales_${player.name}`, 0);
        }, 40);
    }
});

// --- スクリプトイベントの受け取り ---
system.afterEvents.scriptEventReceive.subscribe((event) => {
    // 【機能1】管理者用の強制リセットコマンド: /scriptevent quest:reset
    if (event.id === "quest:reset") {
        refreshAllBoardQuests();
        world.sendMessage("§6[おつかいシステム] 管理者によって掲示板の依頼が強制リフレッシュされました！");
        return;
    }

    // 通常メニューコマンド: /scriptevent quest:menu
    if (event.id !== "quest:menu") return;

    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;

    if (updateBoardIfNeeded()) {
        player.sendMessage("§6[お知らせ] システムの依頼が新しく更新されました！");
    }

    openQuestMainMenu(player);
});

// エンティティがダメージを受けた後のイベントを登録
world.afterEvents.entityHurt.subscribe((event) => {
    const victim = event.hurtEntity; // 攻撃されたエンティティ
    const attacker = event.damageSource.damagingEntity; // 攻撃した側

    // 1. 攻撃した側が「プレイヤー」ではない場合は処理しない
    if (!attacker || attacker.typeId !== "minecraft:player") return;

    // おつかい
    // ※名前は名札（ネームタグ）などで変更した名前、またはスポーンエッグの名前です
    if (victim.typeId === "haruneko:system_villager" && victim.nameTag === "おつかい掲示板") {
        // マイクラBEの仕様上、ダメージ処理のTickとUIの描画が重なるとフォームが閉じてしまうバグがあるため、
        // system.run を使って次のTick（一瞬遅らせて）安全にメニューを開きます
        system.run(() => {
            openQuestMainMenu(attacker); // 叩いたプレイヤーに対してスマホメニューを開く
            if (updateBoardIfNeeded()) {
                player.sendMessage("§6[お知らせ] システムの依頼が新しく更新されました！");
            }
            // 【おまけ】NPCが死なないように、殴られた瞬間にHPを全回復させる安全対策
            const health = victim.getComponent("minecraft:health");
            if (health) {
                health.setCurrentValue(health.defaultValue);
            }
        });
    }   
    // 転職
        // 転職NPCの殴り判定大復活！
    if (victim.typeId === "haruneko:system_villager" && victim.nameTag === "転職") {
        system.run(() => {
            // 叩いたプレイヤーに対してギルド転職画面を起動
            if (typeof show_job_menu === "function") {
                show_job_menu(attacker); 
            }
            // NPCの安全対策HP全回復
            const health = victim.getComponent("minecraft:health");
            if (health) {
                health.setCurrentValue(health.defaultValue);
            }
        });
    }   

    // マイカラン
    if (victim.typeId === "haruneko:system_villager" && victim.nameTag === "マイカラン") {
        // マイクラBEの仕様上、ダメージ処理のTickとUIの描画が重なるとフォームが閉じてしまうバグがあるため、
        // system.run を使って次のTick（一瞬遅らせて）安全にメニューを開きます
        system.run(() => {
            openMarketMainMenu(attacker); // 叩いたプレイヤーに対してスマホメニューを開く
            
            // 【おまけ】NPCが死なないように、殴られた瞬間にHPを全回復させる安全対策
            const health = victim.getComponent("minecraft:health");
            if (health) {
                health.setCurrentValue(health.defaultValue);
            }
        });
    } 
});

// ========================================================
//  処理ループA：毎Tick（1秒に20回）超高速で動かす処理
// ========================================================
system.runInterval(() => {
    // 1. ファントムと村人(行商人)の自動キル
    for (const entity of world.getDimension("overworld").getEntities({ type: "minecraft:phantom" })) {
        entity.kill();
    }
    for (const entity of world.getDimension("overworld").getEntities({ type: "minecraft:villager" })) {
        entity.kill();
    }
    for (const entity of world.getDimension("overworld").getEntities({ type: "minecraft:wandering_trader" })) {
        entity.kill();
    }    
    for (const entity of world.getDimension("overworld").getEntities({ type: "minecraft:trader_llama" })) {
        entity.kill();
    }

    // 3. プレイヤー全員を走査する処理（毎Tick系）
    for (const player of world.getAllPlayers()) {
        const loc = player.location;

        //  資源へのテレポート＆タグ付与判定（X=-5〜5, Y=201〜216, Z=-45〜-49, tag=!shigen）
        if (loc.x >= -5 && loc.x <= 5 && loc.y >= 201 && loc.y <= 216 && loc.z >= -49 && loc.z <= -45) {
            if (!player.hasTag("shigen")) {
                player.runCommand("warp shigen");
                player.addTag("shigen");
            }
        }
    }
}, 1); // 引数 1 ＝ 毎Tick実行の超高速ループ
// ========================================================
// プレコ
// ========================================================
system.runInterval(() => {
    // 💡 players（複数形）にしておくと分かりやすいです
    const players = world.getAllPlayers();

    // 💡 リストの中にいるプレイヤーを1人ずつ「player」に取り出して繰り返す
    for (const player of players) {
        // 1人ずつのplayerに対して実行するので、@sがそのプレイヤーを指すようになります
        player.runCommand(`give @s haruneko:play_coin`);
        player.sendMessage(`§l§4[運営]§eたくさんプレイしてくれてありがとう！君にはプレイコインを上げよう！`);
    }
}, 6000); // ※ 20 は 1秒（20Tick）ごとのループになります

// ========================================================
//  処理ループB：1秒に1回（20Tickごと）で十分な処理（サーバーの大幅軽量化）
// ========================================================
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        //プレイ時間記録
        player.runCommand(`scoreboard players add @s play_timer 1`)
        //  暗視の常時付与（1秒ごとに2秒分付与することでエフェクトを綺麗に維持します）
        player.runCommand("effect @s night_vision 12 255 true");

        //  スポーン位置の自動変更（joinedスコアが0の新規プレイヤーのみ）
        if (getScore(player, "joined") === 0) {
            player.runCommand("execute in overworld run spawnpoint @s 0 63 0");
        }

        //  借金制度（電子マネー残高 electronic_money が マイナス（..-1） のとき）
        const money = getScore(player, "electronic_money");
        let timer = getScore(player, "timer");

        if (money <= -1) {
            // 毎秒タイマーを+1（mcfunctionと完全に秒数を一致させています）
            timer++;
            setScore(player, "timer", timer);
        } else {
            // 借金が完済（0以上）されたらタイマーをリセット
            if (timer > 0) setScore(player, "timer", 0);
        }

        //  借金警告・処罰アラートの完全再現
        if (timer === 60) {
            player.sendMessage(`§c借金を返さないと処罰を食らいます(残り23時間)`);
        } 
        else if (timer === 1380) {
            player.sendMessage(`§4借金を返さないと処罰を食らいます！(残り1時間)`);
            player.runCommand(`title @s title §4借金を返さないと処罰を食らいます！(残り1時間)`);
        } 
        else if (timer === 1430) {
            player.sendMessage(`§4借金を返さないと処罰を食らいます！(残り10分)`);
            player.runCommand(`title @s title §4借金を返さないと処罰を食らいます！(残り10分)`);
        } 
        else if (timer === 1439) {
            player.sendMessage(`§4借金を返さないと処罰を食らいます！(残り1分)`);
            player.runCommand(`title @s title §4借金を返さないと処罰を食らいます！(残り1分)`);
        } 
        //  処罰の執行（タイマーが1440に達した瞬間）
        else if (timer >= 1440) {
            player.runCommand(`title @s subtitle §4今持っている持ち物をすべて削除します`);
            player.runCommand(`title @s title §4処罰を受けます`);
            player.runCommand(`clear @s`); // インベントリ全消去
            
            // 各種スコアボードの再設定
            setScore(player, "joined", 0);
            setScore(player, "electronic_money", 0);
            
            const pScore = getScore(player, "player_score");
            setScore(player, "player_score", pScore + 10);
            
            setScore(player, "timer", 0); // タイマーをリセットして処罰ループを終了
        }
    }
// ここがプレイヤー走査(for)の終わりです。元々ここにあった「}, 20);」を一旦消します。

    // ========================================================
//  初回加入（スターターキット配布＆初期設定）
// ========================================================
// 【解決策】この処理専用のプレイヤーループをここで新しく回すことで、カッコのズレに関係なく100%確実にplayerが動くようになります
for (const player of world.getAllPlayers()) {
    const firstJoinScore = getScore(player, "first_join");

    if (firstJoinScore === 0) {
        // 1. 各種初期アイテムの配布
        player.runCommand("give @s stone_sword");
        player.runCommand("give @s stone_axe");
        player.runCommand("give @s stone_pickaxe");
        player.runCommand("give @s stone_shovel");
        
        player.runCommand("give @s bread 64");
        player.runCommand("give @s bread 64");
        
        player.runCommand("give @s haruneko:1000yen 2");
        player.runCommand("give @s haruneko:smartphone");
        player.runCommand("give @s white_shulker_box");

        addMoney(player, 3000)

        player.runCommand("gamemode s @s");
        player.runCommand("deop @s");
        player.addTag("hub");

        setScore(player, "first_join", 1);

        player.runCommand(`tellraw @s {"rawtext":[{"text":"§l§e[サーバー] ようこそ！スターターキットを支給しました。"}]}`);
        player.runCommand(`tellraw @s {"rawtext":[{"text":"§l§e[サーバー] 早期参加得点でシュルカーボックスをゲットしました"}]}`);

    }
}

}, 20); // ここが一番最後のファイルの末尾（タイマーの終わり）になります！

// ========================================================
//  カジノの椅子自動召喚（一攫千金エリア）
// ========================================================
// 早期実行エラーを100%防ぐため、ここにも1秒に1回動くタイマーを設定して内側に閉じ込めます
system.runInterval(() => {
    try {
        const overworld = world.getDimension("overworld");

        // 1つ目の椅子の座標チェックと召喚
        const hasBench1 = overworld.getEntities({
            type: "haruneko:bench",
            location: { x: 100037, y: 100, z: 100059 },
            volume: { x: 1, y: 1, z: 1 }
        }).length > 0;
        
        if (!hasBench1) {
            overworld.runCommand("summon haruneko:bench 100037 100 100059 0 0");
        }

        // 2つ目の椅子の座標チェックと召喚
        const hasBench2 = overworld.getEntities({
            type: "haruneko:bench",
            location: { x: 100041, y: 100, z: 100059 },
            volume: { x: 1, y: 1, z: 1 }
        }).length > 0;

        if (!hasBench2) {
            overworld.runCommand("summon haruneko:bench 100041 100 100059 0 0");
        }
    } catch (e) {
        // ワールド読み込み時の一瞬のエラーを安全に受け流す保険
    }
}, 20); // 20Tick ＝ 1秒に1回、安全にチェックを実行




world.afterEvents.playerSpawn.subscribe((eventData) => {
    // 初回スポーン（ログイン）時のみ処理
    if (!eventData.initialSpawn) return;
    
    const player = eventData.player;
    system.runTimeout(() => {
        const storage = getPlayerStorage(player.name);
        if (Object.keys(storage).length > 0) {
            player.sendMessage("§e§l[おつかい掲示板]  あなたがオフラインの間に達成されたおつかいのアイテムが届いています！掲示板の受け取り箱を確認してください。");
            try { player.playSound("random.orb"); } catch(e) {}
        }
    }, 40); // ログイン直後は重いため、2秒（40ティック）遅らせて通知
});

system.run(() => {
    // ==========================================================
// 【2.6.0 完全対応版】イベントを使用せず直接登録する公式の仕組み
// ==========================================================
try {
    world.initDynamicProperties((registry) => {
        registry.registerWorldDynamicProperties({
            identifier: "quest:storage_data",
            type: DynamicPropertyType.String,
            maxLength: 2000
        });
    });
    console.warn("[おつかい初期化] 保管庫プロパティの登録に成功しました！");
} catch (e) {
    // 登録タイミングの重複エラーを安全に無視する
}
});


// ---ワープ待機マネージャー（ワープ完了音強化版）---
const activeWarps = new Map();





const warpArgs = ["rtp", "shigen", "hub", "lobby", "casino"];
const waitTime = 3;

system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerEnum("haruneko:warparg", warpArgs);
    ev.customCommandRegistry.registerCommand(
        {
            name: "haruneko:warp",
            description: "指定した場所にテレポートします - §b構文/warp <場所>§r場所一覧 shigen/rtp 資源 hub/robby ハブ casino カジノ",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
            mandatoryParameters: [
                {
                    name: "haruneko:warparg",
                    type: server.CustomCommandParamType.Enum
                }
            ],
            optionalParameters: []
        },
        (origin, arg1) => {
            const player = origin.sourceEntity;
            if (!player) return { status: CustomCommandStatus.Failure, message: "プレイヤーのみ実行できます" };
            if (!warpArgs.includes(arg1)) {
                return { status: CustomCommandStatus.Failure, message: "§cエラー: 正しい引数を指定してください。" };
            }

            // 二重実行防止チェック
            if (activeWarps.has(player.id)) {
                return { status: CustomCommandStatus.Failure, message: "§cエラー: すでにワープ待機中です。" };
            }

            // 引数に応じたテレポート処理を定義してカウントダウンを開始
            switch (arg1) {
                case "rtp":
                case "shigen":
                    startWarpCountdown(player, waitTime, () => {
                        player.addTag("shigen");
                        player.removeTag("hub");
                        teleportRandomly(player);
                    });
                    break;
                case "hub":
                case "lobby":
                    startWarpCountdown(player, waitTime, () => {
                        player.addTag("hub");
                        player.removeTag("shigen");
                        player.runCommand(`execute in overworld run tp @s 0 63 0`)
                    });
                    break;
                /*case "casino":
                    startWarpCountdown(player, waitTime, () => {
                        player.runCommand(`execute in overworld run tp @s -179.45 65.00 280.40 0 0`)
                    });
                        */break;
                default:
                    return { status: CustomCommandStatus.Failure, message: "§cエラー: 正しい引数を指定してください。" };
            }

            return { status: CustomCommandStatus.Success, message: "§aワープのカウントダウンを開始します..." };
        }
    )

    ev.customCommandRegistry.registerCommand(
        {
            name: "haruneko:shigen",
            description: "資源ワールドのRTP（ショートカット） - §b構文/shigen",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
            mandatoryParameters: [],
            optionalParameters: []
        },
        (origin) => {
            const player = origin.sourceEntity;
            if (!player) return { status: CustomCommandStatus.Failure, message: "プレイヤーのみ実行できます" };

            if (activeWarps.has(player.id)) {
                return { status: CustomCommandStatus.Failure, message: "§cエラー: すでにワープ待機中です。" };
            }
            
            startWarpCountdown(player, waitTime, () => {
                player.addTag("shigen");
                player.removeTag("hub");
                teleportRandomly(player);
            });

            return { status: CustomCommandStatus.Success, message: "§a資源へのワープカウントダウンを開始します..." };
        }
    );

    ev.customCommandRegistry.registerCommand(
        {
            name: "haruneko:hub",
            description: "ハブにテレポートします（ショートカット） - §b構文/hub",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
            mandatoryParameters: [],
            optionalParameters: []
        },
        (origin) => {
            const player = origin.sourceEntity;
            if (!player) return { status: CustomCommandStatus.Failure, message: "プレイヤーのみ実行できます" };

            if (activeWarps.has(player.id)) {
                return { status: CustomCommandStatus.Failure, message: "§cエラー: すでにワープ待機中です。" };
            }

            startWarpCountdown(player, waitTime, () => {
                player.addTag("hub");
                player.removeTag("shigen");
                player.runCommand(`execute in overworld run tp @s 0 63 0`)
            });

            return { status: CustomCommandStatus.Success, message: "§aハブへのワープカウントダウンを開始します..." };
        }
    );
    /*ev.customCommandRegistry.registerCommand(
        {
            name: "haruneko:casino",
            description: "カジノにテレポートします（ショートカット）",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
            mandatoryParameters: [],
            optionalParameters: []
        },
        (origin) => {
            const player = origin.sourceEntity;
            if (!player) return { status: CustomCommandStatus.Failure, message: "プレイヤーのみ実行できます" };

            if (activeWarps.has(player.id)) {
                return { status: CustomCommandStatus.Failure, message: "§cエラー: すでにワープ待機中です。" };
            }

            startWarpCountdown(player, waitTime, () => {
                player.runCommand(`execute in overworld run tp @s -179.45 65.00 280.40 0 0`)
            });

            return { status: CustomCommandStatus.Success, message: "§カジノへのワープカウントダウンを開始します..." };
        }
    )*/
});
//タグの名前を共通の変数にしておく
export const CAM_TAG = "in_cinematic_camera";



/**
 * カメラ演出を終了（解除）する関数
 */
function endCinematicCamera(player) {
    // 1. タグを消去
    player.removeTag(CAM_TAG);
    
    // 2. 【戻るときの調整】一人称視点（元の視点）に向けて「1.5秒」かけて滑らかに動いて戻る
    player.runCommand(`camera @s set minecraft:first_person ease 1 in_out_quad`);
    
    // 3. 移動が終わる30ティック（1.5秒）後に完全にカメラをクリア
    system.runTimeout(() => {
        player.camera.clear();
        player.runCommand(`title @s actionbar §aゲームスタート！§r`);
    }, 30);
}

// ─── 【常に監視】スニーク判定 ＆ 自作の発光エフェクト ───
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        // カメラ演出中のプレイヤーに対して処理
        if (player.hasTag(CAM_TAG)) {
            
            // ① しゃがんだらカメラを戻す
            if (player.isSneaking) {
                endCinematicCamera(player);
                continue; // 解除されたら発光処理はスキップ
            }

            // ② 【自作発光システム】
            // プレイヤーの足元に、上空からでもハッキリ見える緑色の「ハッピーな村人」の輝く粒子を発生させる
            const loc = player.location;
            player.runCommand(`particle minecraft:villager_happy_particle ${loc.x} ${loc.y + 1} ${loc.z}`);
            
            // 自分の頭上にも定期的にエフェクトを出して視認性をアップ
            player.runCommand(`particle minecraft:basic_flame_particle ${loc.x} ${loc.y + 2} ${loc.z}`);
        }
    }
}, 1); // 1ティックごとに超高速で実行して発光を維持


// カスタムコマンド登録 (bank)
server.system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:view",
        description: "現在地から150ブロック上の高さから見渡す - §b構文/view キャンセル方法 しゃがむ",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [],
    }, (origin, args) => { // 修正ポイント2: 第2引数「args」を追加（仕様上必須）
        const player = origin.sourceEntity; 
         // beforeEvents内ではカメラを動かせないため、system.runでタイミングをずらして実行
         system.run(() => {
            startCinematicCamera(player);
        });
    });
});

world.afterEvents.entityHitEntity.subscribe((event) => {

    // 攻撃した側を取得
    const attacker = event.damagingEntity;

    // 攻撃された対象を取得
    const target = event.hitEntity;

    // 攻撃者がいなければ終了
    if (!attacker) return;

    // プレイヤー以外なら終了
    if (attacker.typeId !== "minecraft:player") return;

    // プレイヤーのインベントリを取得
    const inventory = attacker.getComponent("minecraft:inventory");

    // 今持っているアイテムを取得
    const selectedItem = inventory.container.getItem(attacker.selectedSlotIndex);

    // アイテムが無ければ終了
    if (!selectedItem) return;

    // 指定武器でなければ終了
    if (selectedItem.typeId !== "haruneko:messhintou") return;

    // 基本ダメージ
    let damage = 5;

    // 基本半径
    let radius = 10;

    // Strength効果を取得
    const strength = attacker.getEffect("minecraft:strength");

    // Strengthが付いている場合
    if (strength) {

        // amplifierは0始まりなので +1 して実レベルにする
        const level = strength.amplifier + 0.1;

        // レベルごとにダメージ増加（1レベルごと+3）
        damage += level * 5;

        // レベルごとに半径増加（1レベルごと+1ブロック）
        radius += level * 10;
    }

    // 対象の位置を中心に周囲のエンティティ取得
    const nearbyEntities = attacker.dimension.getEntities({
        location: target.location,
        maxDistance: radius
    });

    // 取得したエンティティを1体ずつ処理
    for (const entity of nearbyEntities) {

        // 自分は除外
        if (entity.id === attacker.id) continue;

        // 直接攻撃した相手は除外
        if (entity.id === target.id) continue;

        // プレイヤーは攻撃しない（PvE専用）
        if (entity.typeId === "minecraft:player") continue;

        // アイテムの消えない
        if (entity.typeId === "minecraft:item") continue;

        // 計算済みダメージを与える
        entity.applyDamage(damage);
    }
});
const spectateMap = new Map();
const SPECTATE_TAG = "in_player_spectate";

// プレイヤーごとの現在の追加角度（左右・上下）をなめらかに追従させるための記録マップ
const currentYawMap = new Map();
const currentPitchMap = new Map();

// ─── 1. スクリプトイベントの登録 ───
system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== "admin:player_camera") return;

    const spectator = event.sourceEntity;
    if (!spectator || spectator.typeId !== "minecraft:player") return;

    const targetName = event.message.trim();
    if (!targetName) return;

    const allPlayers = world.getAllPlayers();
    const targetPlayer = allPlayers.find(p => p.name === targetName);

    if (!targetPlayer || spectator.id === targetPlayer.id) return;

    // 角度の初期化（正面 0度）
    currentYawMap.set(spectator.id, 0);
    currentPitchMap.set(spectator.id, 0);
    
    startSpectate(spectator, targetPlayer);
});

function startSpectate(spectator, target) {
    spectateMap.set(spectator.id, target.id);
    spectator.addTag(SPECTATE_TAG);
    
    spectator.runCommand(`inputpermission set @s movement disabled`);
    spectator.runCommand(`inputpermission set @s camera disabled`);

    spectator.sendMessage(`§a[システム] ${target.name} の三人称・上斜め後ろ観戦を開始しました。§r`);
}

function endSpectate(spectator) {
    spectateMap.delete(spectator.id);
    currentYawMap.delete(spectator.id);
    currentPitchMap.delete(spectator.id);
    spectator.removeTag(SPECTATE_TAG);
    
    spectator.camera.clear();
    spectator.runCommand(`inputpermission set @s movement enabled`);
    spectator.runCommand(`inputpermission set @s camera enabled`);

    // 安全のためアイテム欄を真ん中（スロット4）に戻す
    spectator.selectedSlotIndex = 4;

    spectator.sendMessage("§e[システム] 観戦モードを解除しました。§r");
}

// ─── 2. 【上斜め後ろ視点】枠1で真下、枠2〜8で周りを見回すループ ───
system.runInterval(() => {
    for (const spectator of world.getAllPlayers()) {
        if (!spectator.hasTag(SPECTATE_TAG)) continue;

        const slot = spectator.selectedSlotIndex;

        // 【最優先】一番右端（スロット8）が選ばれたら100%確実に即解除
        if (slot === 8) {
            endSpectate(spectator);
            continue;
        }

        const targetId = spectateMap.get(spectator.id);
        const target = world.getAllPlayers().find(p => p.id === targetId);

        if (!target) {
            endSpectate(spectator);
            continue;
        }

        // スロット（0〜7）に応じた追加角度（左右：targetYaw, 上下：targetPitch）の計算
        let targetYaw = 0;
        let targetPitch = 0;

        // 斜め後ろからの視点なので、デフォルトで少し見下ろすようにベースで15度下を向かせます
        let basePitch = 15;

        switch (slot) {
            case 0: 
                // 枠1：プレイヤーを完全に真上から見下ろす（ベース角度を無視して、カメラ単体で真下90度を向くように調整）
                targetYaw = 0;
                targetPitch = 90 - tRotX_Fix(target.getRotation().x); 
                break;
            case 1: targetYaw = -135; break;                         // 枠2：左斜め後ろを見る
            case 2: targetYaw = -90; break;                          // 枠3：真左を向く
            case 3: targetYaw = -45; break;                          // 枠4：左斜め前を見る
            case 4: targetYaw = 0; targetPitch = 0; break;           // 枠5：正面（標準の上斜め後ろ）
            case 5: targetYaw = 45; break;                           // 枠6：右斜め前を見る
            case 6: targetYaw = 90; break;                           // 枠7：真右を向く
            case 7: targetYaw = 135; break;                          // 枠8：右斜め後ろを見る
        }

        // 現在の角度を取得（なければ0）
        let cYaw = currentYawMap.get(spectator.id) || 0;
        let cPitch = currentPitchMap.get(spectator.id) || 0;

        // 視点移動が滑らかになるよう補正
        cYaw += (targetYaw - cYaw) * 0.2;
        cPitch += (targetPitch - cPitch) * 0.2;

        currentYawMap.set(spectator.id, cYaw);
        currentPitchMap.set(spectator.id, cPitch);

        // 相手の頭の位置とベース角度を取得
        const tLoc = target.getHeadLocation();
        const tRot = target.getRotation(); 

        // 相手の見ている正面の逆方向（真後ろ）を計算
        const viewDir = target.getViewDirection();
        
        // 【上斜め後ろのカメラ配置】
        // 相手の頭から「真後ろに2.5ブロック」引き去り、さらに「上に2.0ブロック」上げた高い位置
        const camX = tLoc.x - viewDir.x * 2.5;
        const camY = tLoc.y - viewDir.y * 2.5 + 2.0;
        const camZ = tLoc.z - viewDir.z * 2.5;

        // 角度のブレンド（ベースの首の向き ＋ デフォルトの見下ろし15度 ＋ スロットの追加角度）
        let finalPitch = tRot.x + basePitch + cPitch;
        let finalYaw = tRot.y + cYaw;

        // 枠1のときは完全に真下（90度）に固定されるようにブレーキをかける
        if (slot === 0) {
            finalPitch = 90;
        }

        // 上下角度の安全ブレーキ（真上-90度〜真下90度の限界値を超えないように制限）
        const safePitch = Math.max(-90, Math.min(90, finalPitch));

        // カメラコマンドを毎ティック更新して追従
        spectator.runCommand(`camera @s set minecraft:free ease 0.05 linear pos ${camX} ${camY} ${camZ} rot ${safePitch} ${finalYaw}`);
        
        // 画面下部にガイドを表示
        spectator.runCommand(`titleraw @s actionbar {"rawtext":[{"text":"§7[上斜め後ろ観戦中: §b${target.name}§7]\n§e【枠1】真下を見下ろす  【枠2〜8】360度見回す  §c【枠9】解除§r"}]}`);
    }
}, 1);

// 枠1で相手のピッチ（上下角度）に左右されず、確実に真下を向かせるための補助関数
function tRotX_Fix(x) {
    return x;
}

// --- カスタムコマンド登録処理 ---
server.system.beforeEvents.startup.subscribe(ev => {
    const intParamType = server.CustomCommandParamType.Int || server.CustomCommandParamType.Integer;

    ev.customCommandRegistry.registerEnum("haruneko:homeselect", ["set", "warp", "menu", "1", "2", "3", "4", "5"]);
    
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:home",
        description: "ホームコマンド - §b構文/haruneko:home <1-5|menu>§r または §b/haruneko:home set <1-5>",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [
            {
                name: "haruneko:homeselect",
                type: server.CustomCommandParamType.Enum
            }
        ],
        optionalParameters: [
            {
                name: "haruneko:homenumber",
                type: intParamType
            }
        ],
    }, (origin, arg1, arg2) => {  
        const player = origin.sourceEntity;
        if (!player) return;

        let cmdMode = arg1;
        let cmdSlot = arg2;

        if (cmdMode === "menu") {
            server.system.run(() => {
                opensetwarpmenu(player, WAIT_TIME);
            });
            return;
        }

        if (cmdMode === "1" || cmdMode === "2" || cmdMode === "3" || cmdMode === "4" || cmdMode === "5") {
            cmdSlot = parseInt(cmdMode);
            cmdMode = "warp";
        }

        if (cmdSlot === undefined || isNaN(cmdSlot)) {
            cmdSlot = 1;
        }

        if (cmdSlot < 1 || cmdSlot > 5) {
            player.sendMessage(`§c[Home] ホーム番号は 1 から 5 の間で指定してください。`);
            return;
        }

        // コマンド直打ちの際のロック（枠の購入状態）チェック
        const lockKey = `home_lock_${cmdSlot}`;
        const isUnlocked = (cmdSlot <= 3) || (player.getDynamicProperty(lockKey) === true);

        if (!isUnlocked) {
            player.sendMessage(`§c[Home] スロット ${cmdSlot} はロックされています。メニュー画面（/haruneko:home menu）から枠を購入して解放してください。`);
            return;
        }

        const propertyKey = `home_slot_${cmdSlot}`;

        // --- 設定 (set) 処理 ---
        if (cmdMode === "set") {
            server.system.run(() => {
                const location = player.location;
                const dimension = player.dimension.id;

                const homeData = {
                    x: Math.floor(location.x),
                    y: Math.floor(location.y),
                    z: Math.floor(location.z),
                    dim: dimension
                };

                player.setDynamicProperty(propertyKey, JSON.stringify(homeData));
                player.sendMessage(`§a[Home] 現在の座標をホーム [${cmdSlot}] に設定しました！`);
            });
            return;
        } 
        
        // --- テレポート (warp) 処理 ---
        if (cmdMode === "warp") {
            server.system.run(() => {
                const rawData = player.getDynamicProperty(propertyKey);

                if (!rawData) {
                    player.sendMessage(`§c[Home] ホーム [${cmdSlot}] が設定されていません。`);
                    return;
                }

                try {
                    const homeData = JSON.parse(rawData);
                    
                    startWarpCountdown(player, WAIT_TIME, () => {
                        player.teleport(
                            { x: homeData.x, y: homeData.y, z: homeData.z },
                            { dimension: world.getDimension(homeData.dim) }
                        );
                        player.sendMessage(`§e[Home] ホーム [${cmdSlot}] へテレポートしました！`);
                    });
                } catch (error) {
                    player.sendMessage(`§c[Home] テレポートに失敗しました。`);
                }
            });
            return;
        }

        player.sendMessage(`§4エラー:引数が正しくありません。`);
    });
});





































// 現在、誰が誰とLINE画面を開いて通信しているかをリアルタイムで記録・管理するための「メモ帳」を作ります
const activeChatSessions = new Map();

// 1つのトークルーム（チャット欄）に、最大で何行までメッセージを記憶して画面に並べるかを「100行」と決めます
const MAX_LINES = 100;

// 2人のプレイヤーの名前から、データ保存用の正確なラベル名（引き出しの鍵）を作る関数です
function getChatKey(playerA, playerB) {
  const sorted = [playerA, playerB].sort();
  // 配列を文字列の形にバグなく繋ぎ合わせて、データ保存用の「line_chat:名前A:名前B」というキーを作ります
  return `line_chat:${sorted}:${sorted}`;
}

// プレイヤー個人の「友だちリスト」をセーブデータに保存するための、専用のラベル名を作る関数です
function getFriendKey(playerName) {
  return `line_friends:${playerName}`;
}

// 指定された2人の過去のチャット履歴（メッセージの束）を、セーブデータから読み込んで持ってくる関数です
function loadChatHistory(playerA, playerB) {
  const key = getChatKey(playerA, playerB);
  const rawData = world.getDynamicProperty(key);

  if (typeof rawData !== "string" || rawData.length === 0) return [];
  try {
    const parsed = JSON.parse(rawData);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// プレイヤーがこれまでに誰を友だち登録したかの「友だち名前リスト」を、セーブデータから読み込む関数です
function loadFriends(playerName) {
  const key = getFriendKey(playerName);
  const rawData = world.getDynamicProperty(key);

  if (typeof rawData !== "string" || rawData.length === 0) return [];
  try {
    const parsed = JSON.parse(rawData);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 新しく更新された「友だち名前リスト」を、マイクラのセーブデータ箱にしっかり書き込んで保存する関数です
function saveFriends(playerName, friendList) {
  const key = getFriendKey(playerName);
  try {
    world.setDynamicProperty(key, JSON.stringify(friendList));
  } catch {}
}

// AさんとBさんが、お互いに友だち登録し合っているかどうかを調べる関数です
function isFriend(playerA, playerB) {
  if (playerA === playerB) return true; // Keepメモはいつでも友だち判定
  const listA = loadFriends(playerA);
  const listB = loadFriends(playerB);
  return listA.includes(playerB) && listB.includes(playerA);
}

// 自分が相手に「友だち申請」を送る関数です
function addFriendRequest(sender, receiver) {
  const list = loadFriends(sender);
  if (!list.includes(receiver)) {
    list.push(receiver);
    saveFriends(sender, list);
  }
}

// メッセージを送った時の「日本時間（JST）」を取得する関数です
function getJSTTime() {
  const now = new Date();
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const hour = String(jst.getUTCHours()).padStart(2, "0");
  const minute = String(jst.getUTCMinutes()).padStart(2, "0");
  return `${hour}:${minute}`;
}

//  【実行者バグ完全回避！】運営用チャット記録確認コマンドの受け取り口
// /scriptevent admin:line プレイヤー名 と打つと、コマンドを送信した全員（運営）の画面に「対象の友だち選択メニュー」がLINEのUI画面として飛び出します！
system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id !== "admin:line") return;

  const targetPlayerName = event.message?.trim();

  if (!targetPlayerName) {
    for (const p of world.getAllPlayers()) {
      p.sendMessage("§c[運営用] 使い方: /scriptevent admin:line <プレイヤー名>");
    }
    return;
  }

  // コマンドを実行したすべての運営プレイヤーに対して、対象プレイヤーのLINE画面を「のぞき見モード」で表示します
  for (const adminPlayer of world.getAllPlayers()) {
    system.run(() => {
      openAdminFriendSelectMenu(adminPlayer, targetPlayerName);
    });
  }
});
//  運営専用：対象プレイヤーの友だち選択画面をのぞき見るUI
function openAdminFriendSelectMenu(adminPlayer, targetPlayerName) {
    const form = new CustomForm(adminPlayer, ` 監視: ${targetPlayerName} のLINE`);
  
    const chatTargets = [targetPlayerName];
    const dropdownItems = [{ label: " Keepメモ（自分専用）", value: 0 }];
  
    // 1. 今オンラインのプレイヤー（自分以外）を全員取得
    const onlinePlayers = world.getAllPlayers()
      .filter(p => p.name !== targetPlayerName)
      .map(p => p.name);
  
    // 2. 対象プレイヤーが過去に登録した友だちのリストを読み込み
    const targetFriends = loadFriends(targetPlayerName);
    const distinctNames = Array.from(new Set([...onlinePlayers, ...targetFriends])).sort();
  
    let indexCounter = 1;
    for (const name of distinctNames) {
      if (name === targetPlayerName) continue;
      
      // オンラインにいる人、または過去に相互友だちになった人なら無条件でのぞき見対象としてリストに並べます
      if (onlinePlayers.includes(name) || isFriend(targetPlayerName, name)) {
        chatTargets.push(name);
        dropdownItems.push({ label: ` ${name}`, value: indexCounter });
        indexCounter++;
      }
    }
  
    form.label(`§e※これは「${targetPlayerName}」のアカウント画面をのぞき見しています。`);
    form.label("§7トーク履歴を見たい相手を選んで「のぞき見する」を押してください。");
    
    const dropdownObservable = new ObservableNumber(0, { clientWritable: true });
    form.dropdown("チャット相手を選択", dropdownObservable, dropdownItems.map(item => ({ label: item.label, value: item.value })));
  
    // 1. 【のぞき見する】ボタン
    form.button(" トーク履歴をのぞき見する", () => {
      const selectedValue = Number(dropdownObservable.getData());
      const friendName = chatTargets[selectedValue];
      if (!friendName) return;
  
      try { form.close(); } catch {}
      system.run(() => openAdminLineChat(adminPlayer, targetPlayerName, friendName));
    });
  
    // 2. 【閉じる】ボタン
    form.button(" 閉じる", () => {
      try { form.close(); } catch {}
    });
  
    form.show();
  }
  
  // メッセージを保存し、オンラインの相手がいれば新着通知を送る関数です（通常のプレイヤー用）
  function saveMessage(sender, receiver, text) {
    const messageText = String(text).trim();
    if (!messageText) return;
  
    const key = getChatKey(sender, receiver);
    const history = loadChatHistory(sender, receiver);
  
    history.push({
      sender,
      text: messageText,
      time: getJSTTime(),
    });
  
    while (history.length > MAX_LINES) {
      history.shift();
    }
  
    try {
      world.setDynamicProperty(key, JSON.stringify(history));
    } catch {
      return;
    }
  
    for (const session of activeChatSessions.values()) {
      const isSenderScreen = session.player.name === sender && session.target === receiver;
      const isReceiverScreen = session.player.name === receiver && session.target === sender;
      const isKeepMemo = sender === receiver && session.player.name === sender && session.target === sender;
  
      if (!isSenderScreen && !isReceiverScreen && !isKeepMemo) continue;
  
      updateChatScreenValues(session.player.name, session.target, session.lineObservables);
    }
  
    if (sender === receiver) return;
  
    const targetPlayer = world.getAllPlayers().find((player) => player.name === receiver);
    if (!targetPlayer) return;
  
    targetPlayer.sendMessage(`§e[LINE] §f${sender}さんから新着メッセージがあります！`);
    try {
      targetPlayer.playSound("random.levelup", { volume: 1, pitch: 1.5 });
    } catch {}
  }
  
  //  通常プレイヤー用：友だち選択・メインメニュー画面（フレンド自動出現対応版）
  function openFriendSelectMenu(player) {
    activeChatSessions.delete(player.name);
  
    const form = new CustomForm(player, " LINE メニュー");
  
    const chatTargets = [player.name];
    const dropdownItems = [{ label: " Keepメモ（自分専用）", value: 0 }];
  
    // 1. 今ワールドにいるオンラインのプレイヤー（自分以外）を全員取得
    const onlinePlayers = world.getAllPlayers()
      .filter(p => p.name !== player.name)
      .map(p => p.name);
  
    // 2. 自分が過去に登録した友だちのリストを読み込み
    const myFriends = loadFriends(player.name);
    const distinctNames = Array.from(new Set([...onlinePlayers, ...myFriends])).sort();
  
    let indexCounter = 1;
    for (const name of distinctNames) {
      if (name === player.name) continue;
      
      // 今オンラインにいる人、または過去に相互友だちになった人なら無条件で選択肢に出現させます！
      if (onlinePlayers.includes(name) || isFriend(player.name, name)) {
        chatTargets.push(name);
        dropdownItems.push({ label: ` ${name}`, value: indexCounter });
        indexCounter++;
      }
    }
  
    form.label("§7トークする相手を選ぶか、友だちの管理を行ってください。");
    
    const dropdownObservable = new ObservableNumber(0, { clientWritable: true });
    form.dropdown("チャットしたい相手", dropdownObservable, dropdownItems.map(item => ({ label: item.label, value: item.value })));
  
    // 1. 【トークルームを開く】ボタン
    form.button(" トークルームを開く", () => {
      const selectedValue = Number(dropdownObservable.getData());
      const targetName = chatTargets[selectedValue];
      if (!targetName) return;
  
      try { form.close(); } catch {}
      system.run(() => openLineChat(player, targetName));
    });
  
    // 2. 【友だちを追加・承認する】ボタン
    form.button(" 友だちを追加・承認する", () => {
      try { form.close(); } catch {}
      system.run(() => openAddFriendMenu(player));
    });
  
    // 3. 【閉じる】ボタン
    form.button(" 閉じる", () => {
      activeChatSessions.delete(player.name);
      try { form.close(); } catch {}
    });
  
    form.show();
  }
// チャット画面の文字（100行分）を、最新の過去ログデータに合わせてすべて書き換える関数です（通常プレイヤー用）
function updateChatScreenValues(playerName, targetName, lineObservables) {
    const history = loadChatHistory(playerName, targetName);
    const isKeepMemo = playerName === targetName;
  
    const startIndex = Math.max(0, lineObservables.length - history.length);
  
    for (let i = 0; i < lineObservables.length; i++) {
      const observable = lineObservables[i];
      if (!observable) continue;
  
      const historyIndex = i - startIndex;
      const message = history[historyIndex];
  
      if (message && historyIndex >= 0) {
        let lineText;
  
        if (isKeepMemo) {
          lineText = `§8[${message.time}] §e §f${message.text}`;
        } else {
          const isOwnMessage = message.sender === playerName;
          const displayName = isOwnMessage ? "§aMe" : "§bYou";
          lineText = `§8[${message.time}] ${displayName}§7: §f${message.text}`;
        }
  
        observable.setData(lineText + " ".repeat(i));
        continue;
      }
  
      if (history.length === 0 && i === lineObservables.length - 1) {
        observable.setData(
          isKeepMemo ? "§7 メモはありません" : "§7 トーク履歴はありません",
        );
        continue;
      }
  
      observable.setData(" ".repeat(i + 1));
    }
  }
  
  //  【鍵のバグ完全修正！】運営専用：指定されたトークルームの「のぞき見専用」画面
  function openAdminLineChat(adminPlayer, targetName, friendName) {
    const isKeepMemo = targetName === friendName;
    
    const titleText = isKeepMemo 
      ? ` 監視: ${targetName}  Keepメモ` 
      : ` 監視: ${targetName}  ${friendName}`;
  
    const form = new CustomForm(adminPlayer, titleText);
  
    form.label("§e※閲覧専用モードです。メッセージの送信や変更はできません。");
    form.label("§8画面を上下にスクロールして過去ログを確認できます。");
  
    //  第1回の getChatKey 関数が作る、実際の保存名（カンマ配列バグ対応）と1文字の狂いもなく完全に一致する探索ルート
    const sortedArray = [targetName, friendName].sort();
    const keysToCheck = [
      `line_chat:${sortedArray}:${sortedArray}`, 
      `line_chat:${sortedArray.join(":")}:${sortedArray.join(":")}`,
      `line_chat:${sortedArray.join(":")}`,
      `line_chat:${sortedArray}`
    ];
  
    let historyData = [];
  
    for (const exactKey of Array.from(new Set(keysToCheck))) {
      const rawData = world.getDynamicProperty(exactKey);
      if (typeof rawData === "string" && rawData.length > 0) {
        try {
          const parsed = JSON.parse(rawData);
          if (Array.isArray(parsed) && parsed.length > 0) {
            historyData = parsed;
            break;
          }
        } catch {}
      }
    }
  
    const lineCount = historyData.length === 0 ? 1 : MAX_LINES;
    const startIndex = Math.max(0, lineCount - historyData.length);
  
    for (let i = 0; i < lineCount; i++) {
      const historyIndex = i - startIndex;
      const msg = historyData[historyIndex];
  
      if (msg && historyIndex >= 0) {
        let lineText;
        if (isKeepMemo) {
          lineText = `§8[${msg.time}] §e §f${msg.text}`;
        } else {
          const isTargetOwn = msg.sender === targetName;
          const displayName = isTargetOwn ? "§aMe" : "§bYou";
          lineText = `§8[${msg.time}] ${displayName}§7: §f${msg.text}`;
        }
        form.label(lineText);
      } else {
        if (historyData.length === 0 && i === 0) {
          form.label(isKeepMemo ? "§7 メモはありません" : "§7 トーク履歴はありません");
        } else {
          form.label("");
        }
      }
    }
  
    form.button("↩ 友だち選択に戻る", () => {
      try { form.close(); } catch {}
      system.run(() => openAdminFriendSelectMenu(adminPlayer, targetName));
    });
  
    form.button(" 閉じる", () => {
      try { form.close(); } catch {}
    });
  
    form.show();
  }
  
  //  一般プレイヤー用：友だち追加・承認画面
  function openAddFriendMenu(player) {
    const form = new CustomForm(player, " 友だち追加・承認");
  
    const onlinePlayers = world.getAllPlayers()
      .filter((target) => target.name !== player.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  
    if (onlinePlayers.length === 0) {
      form.label("§c現在、あなた以外のプレイヤーはオンラインではありません。");
      form.button("↩ 戻る", () => {
        try { form.close(); } catch {}
        system.run(() => openFriendSelectMenu(player));
      });
      form.show();
      return;
    }
  
    const dropdownItems = [];
    const myFriends = loadFriends(player.name);
  
    for (const target of onlinePlayers) {
      const targetFriends = loadFriends(target.name);
      const hasSent = myFriends.includes(target.name);
      const hasReceived = targetFriends.includes(player.name);
  
      let statusLabel = "";
      if (hasSent && hasReceived) {
        statusLabel = "【互いに友だち】";
      } else if (hasSent) {
        statusLabel = "【申請中】";
      } else if (hasReceived) {
        statusLabel = "【あなたに申請中！】";
      } else {
        statusLabel = "【未登録】";
      }
  
      dropdownItems.push({
        label: ` ${target.name} ${statusLabel}`,
        name: target.name
      });
    }
  
    form.label("§7プレイヤーを選択して、友だち申請（または承認）を行えます。");
    const dropdownObservable = new ObservableNumber(0, { clientWritable: true });
    form.dropdown("対象のプレイヤー", dropdownObservable, dropdownItems.map((item, idx) => ({ label: item.label, value: idx })));
  
    form.button(" 友だちを申請 / 承認する", () => {
      const selectedIdx = Number(dropdownObservable.getData());
      const targetName = dropdownItems[selectedIdx]?.name;
      if (!targetName) return;
  
      addFriendRequest(player.name, targetName);
  
      if (isFriend(player.name, targetName)) {
        player.sendMessage(`§a[LINE] ${targetName}さんと相互友だちになりました！トークが可能です。`);
        const targetPlayer = world.getAllPlayers().find(p => p.name === targetName);
        if (targetPlayer) {
          targetPlayer.sendMessage(`§a[LINE] ${player.name}さんと相互友だちになりました！`);
        }
      } else {
        player.sendMessage(`§e[LINE] ${targetName}さんに友だち申請を送りました。（相手の承認を待っています）`);
      }
  
      try { form.close(); } catch {}
      system.run(() => openAddFriendMenu(player));
    });
  
    form.button("↩ 戻る", () => {
      try { form.close(); } catch {}
      system.run(() => openFriendSelectMenu(player));
    });
  
    form.show();
  }
  
  //  一般プレイヤー用：トークルーム画面（メッセージの送受信画面）
  function openLineChat(player, targetPlayerName) {
    activeChatSessions.delete(player.name);
  
    const isKeepMemo = player.name === targetPlayerName;
    const titleText = isKeepMemo ? " Keepメモ" : ` ${targetPlayerName} とのトーク`;
  
    const form = new CustomForm(player, titleText);
  
    form.label(isKeepMemo ? "§7自分専用のメモです。" : `§7${targetPlayerName}とのトーク履歴です。（オフラインでも届きます）`);
    form.label("§8画面を上下にスクロールできます。");
  
    const lineObservables = [];
    for (let i = 0; i < MAX_LINES; i++) {
      const observable = new ObservableString(" ".repeat(i + 1));
      lineObservables.push(observable);
      form.label(observable);
    }
  
    updateChatScreenValues(player.name, targetPlayerName, lineObservables);
  
    const inputObservable = new ObservableString("", { clientWritable: true });
    form.textField("メッセージ", inputObservable, { placeholder: "メッセージを入力..." });
  
    form.button(" 送信", () => {
      const text = String(inputObservable.getData() ?? "").trim();
      if (!text) {
        player.sendMessage("§cメッセージを入力してください。");
        return;
      }
  
      saveMessage(player.name, targetPlayerName, text);
      inputObservable.setData("");
    });
  
    form.button("↩ 戻る", () => {
      activeChatSessions.delete(player.name);
      try { form.close(); } catch {}
      system.run(() => openFriendSelectMenu(player));
    });
  
    form.button(" 閉じる", () => {
      activeChatSessions.delete(player.name);
      try { form.close(); } catch {}
    });
  
    activeChatSessions.set(player.name, {
      player,
      target: targetPlayerName,
      lineObservables,
      form,
    });
  
    try {
      const result = form.show();
      if (result?.finally) {
        result.finally(() => {
          const currentSession = activeChatSessions.get(player.name);
          if (currentSession?.lineObservables === lineObservables) {
            activeChatSessions.delete(player.name);
          }
        });
      }
    } catch {
      activeChatSessions.delete(player.name);
    }
  }
  
  // プレイヤーがマイクラのサーバーから退出（ログアウト）したときの処理です
  world.afterEvents.playerLeave.subscribe((event) => {
    activeChatSessions.delete(event.playerName);
  });

// 曜日を格納した配列を用意（0が日曜日、6が土曜日になります）
const dayOfWeekNames = ["日", "月", "火", "水", "木", "金", "土"];

// 日本時間（JST）の現在の日付を取得
const now = new Date(Date.now() + 9 * 60 * 60 * 1000); 
const dayOfWeekNum = now.getDay(); // 0～6の数値を返す
const currentDayName = dayOfWeekNames[dayOfWeekNum];



















// 発動条件にするアイテムのID
const TRIGGER_ITEM_ID = "haruneko:halloween_scythe";
// 索敵範囲（マス）
const SEARCH_RADIUS = 25;
world.afterEvents.itemUse.subscribe((event) => {
    const player = event.source;
    const item = event.itemStack;

    // 指定したアイテム以外は無視
    if (!item || item.typeId !== TRIGGER_ITEM_ID) return;

    // 【追加機能】自分が hub タグを持っていたらテキストを出して発動をキャンセル
    try {
        let isHub = false;
        if (typeof player.hasTag === "function") {
            isHub = player.hasTag("hub");
        } else if (typeof player.getTags === "function") {
            isHub = player.getTags().includes("hub");
        }
        
        if (isHub) {
            player.sendMessage("§cあなたは『hub』タグを持っているため、このスキルを使用できません。");
            return;
        }
    } catch(e) {}

    // 25マス以内の最も近いMobを取得（hub持ちは getClosestMob 側で自動的に除外されます）
    const target = getClosestMob(player, SEARCH_RADIUS);
    
    // ターゲットが本当に対象として有効かチェック
    if (!target || !target.location) {
        player.sendMessage("§c周囲25マス以内にターゲットが見つかりません。");
        return;
    }

    // プレイヤーからターゲットへの視線（障害物）チェック
    if (hasObstacle(player, target)) {
        player.sendMessage("§cターゲットとの間に障害物があるためキャンセルされました。");
        return;
    }

    // ロックオン開始時のアニメーション
    try {
        player.playAnimation("animation.player.attack.rotations", { blendOutTime: 0.2 });
    } catch (e) {}

    let tickCount = 0;
    
    // シークエンス開始（1秒の凝視タメ ＋ 瞬間移動・即死）
    const runId = system.runInterval(() => {
        // ターゲットの生存確認
        try {
            if (!target || !target.location) {
                system.clearRun(runId);
                return;
            }
        } catch (e) {
            system.clearRun(runId);
            return;
        }

        tickCount++;

        // サーバーとクライアントの同期を強制するため、現在の位置で毎tick向き直りテレポート
        const currentLoc = player.location;
        const currentRotation = calculateRotation(player, target.location);
        
        try {
            player.teleport(currentLoc, { rotation: currentRotation });
        } catch (e) {}

        // タメ中、プレイヤーの目の前にソニックブームを発生させる
        try {
            const viewDir = player.getViewDirection();
            const pLoc = player.location;
            const particleLoc = {
                x: pLoc.x + viewDir.x * 1.5,
                y: pLoc.y + 1.2 + viewDir.y * 1.5,
                z: pLoc.z + viewDir.z * 1.5
            };
            player.dimension.spawnParticle("minecraft:sonic_boom", particleLoc);
        } catch (e) {}

        // しっかり1秒間（20 ticks）凝視を維持します
        if (tickCount < 20) {
            // 4tickに1回、タメ中の怪しい音を鳴らす
            if (tickCount % 4 === 0) {
                player.dimension.playSound("warden.ambient", player.location, { volume: 0.5, pitch: 1.5 });
            }
            return; 
        }

        // --- 1秒（20 ticks）経過した瞬間にここから下が実行されて終了 ---
        system.clearRun(runId);

        const startLoc = { x: player.location.x, y: player.location.y, z: player.location.z }; // 移動前の位置を記録
        const tLoc = target.location;
        const finalRotation = calculateRotation(player, tLoc);

        // 1. ターゲットの目の前へ瞬間移動
        try {
            player.teleport({ x: tLoc.x, y: tLoc.y, z: tLoc.z }, { rotation: finalRotation });
        } catch (e) {
            return;
        }

        // 2. 移動経路（元の位置から敵の位置まで）に一列にソニックブームを出す
        try {
            spawnLineParticles(player.dimension, "minecraft:sonic_boom", startLoc, tLoc, 1.5);
        } catch (e) {}

        // 3. 着地瞬間の大音響ソニックブーム演出と即死処理
        try {
            player.dimension.playSound("warden.sonic_boom", tLoc, { volume: 1.0, pitch: 1.0 });
            target.kill();
            player.dimension.spawnParticle("minecraft:large_explosion", tLoc);
            player.sendMessage("§aターゲットを仕留めました！");
        } catch (e) {}

    }, 1); // 1 tick（0.05秒）ごとに実行
});


/**
 * 2点間の直線（移動経路）に等間隔でパーティクルを発生させる関数
 */
function spawnLineParticles(dimension, particleId, start, end, interval = 1.5) {
    const dx = end.x - start.x;
    const dy = (end.y + 1) - (start.y + 1); // 目線の高さに補正
    const dz = end.z - start.z;
    const distance = Math.hypot(dx, dy, dz);

    if (distance === 0) return;

    // 進行方向の単位ベクトル
    const stepX = (dx / distance) * interval;
    const stepY = (dy / distance) * interval;
    const stepZ = (dz / distance) * interval;

    // 間隔ごとにパーティクルを配置
    let currentDist = 0;
    let currentX = start.x;
    let currentY = start.y + 1; // 地面ではなく少し浮かせた位置
    let currentZ = start.z;

    while (currentDist < distance) {
        dimension.spawnParticle(particleId, { x: currentX, y: currentY, z: currentZ });
        currentX += stepX;
        currentY += stepY;
        currentZ += stepZ;
        currentDist += interval;
    }
}

/**
 * 周囲の最も近いMobを取得する関数（hubタグ持ちを除外する修正版）
 */
function getClosestMob(player, radius) {
    const entities = player.dimension.getEntities({
        location: player.location,
        maxDistance: radius
    });

    let closestEntity = null;
    let minDistance = radius + 1;

    for (const entity of entities) {
        if (entity.id === player.id) continue;
        if (entity.typeId === "minecraft:item") continue;
        if (entity.typeId === "minecraft:npc") continue;
        
        // 【追加】"hub" というタグを持っている場合はターゲットから除外
        if (entity.hasTag("hub")) continue;

        const dist = Math.hypot(
            entity.location.x - player.location.x,
            entity.location.y - player.location.y,
            entity.location.z - player.location.z
        );

        if (dist < minDistance) {
            minDistance = dist;
            closestEntity = entity;
        }
    }
    return closestEntity;
}

/**
 * プレイヤーとMobの間に障害物（ブロック）があるか判定する関数
 */
function hasObstacle(player, target) {
    const startLoc = { x: player.location.x, y: player.location.y + 1.5, z: player.location.z }; 
    const targetLoc = { x: target.location.x, y: target.location.y + 1, z: target.location.z };

    const dir = {
        x: targetLoc.x - startLoc.x,
        y: targetLoc.y - startLoc.y,
        z: targetLoc.z - startLoc.z
    };
    const distance = Math.hypot(dir.x, dir.y, dir.z);
    
    if (distance < 1.5) return false; 

    dir.x /= distance;
    dir.y /= distance;
    dir.z /= distance;

    const raycastResult = player.dimension.getBlockFromRay(startLoc, dir, { maxDistance: distance });
    
    if (raycastResult && raycastResult.block) {
        if (!raycastResult.block.isAir && !raycastResult.block.isLiquid) {
            return true;
        }
    }
    return false;
}

/**
 * ターゲットの座標に向けた首の角度（Rotation）のオブジェクトを計算して返す関数
 */
function calculateRotation(player, targetLoc) {
    const pLoc = player.location;
    const dx = targetLoc.x - pLoc.x;
    const dy = targetLoc.y - (pLoc.y + 1.5);
    const dz = targetLoc.z - pLoc.z;

    let yaw = Math.atan2(-dx, dz) * (180 / Math.PI);
    const distance2D = Math.hypot(dx, dz);
    let pitch = -Math.atan2(dy, distance2D) * (180 / Math.PI);

    return { x: pitch, y: yaw };
}







// === 設定項目 ===

// ユーザー指定のパラメータ
const DASH_SPEED = 10.0;       // 突進のテレポート速度
const DASH_DURATION = 3;      // 突進が続く時間（フレーム数）
const DAMAGE_RADIUS = 3.5;    // 攻撃判定の半径（ブロック数）
const DAMAGE_AMOUNT = 10;      // 与えるダメージ量

// クールタイムを1秒（20フレーム）に設定
const COOLDOWN_TIME = 20;     
const PLAY_ANIMATION = "animation.player.attack.rotations"; // 突進時のアニメーション

// クールタイム管理用のMap
const cooldownMap = new Map();



// --- 3. スキル発動ロジック（左クリック検知・変数名維持） ---
world.afterEvents.playerSwingStart.subscribe((event) => {
    const player = event.player;
    if (!player) return;

    const inventory = player.getComponent("inventory");
    if (!inventory || !inventory.container) return;
    const item = inventory.container.getItem(player.selectedSlotIndex);
    if (!item || item.typeId !== TRIGGER_ITEM_ID) return;

    // クールタイムチェック
    const currentTick = system.currentTick;
    if (cooldownMap.has(player.id)) {
        const nextAvailableTick = cooldownMap.get(player.id);
        if (currentTick < nextAvailableTick) {
            const remainingSeconds = ((nextAvailableTick - currentTick) / 20).toFixed(1);
            player.onScreenDisplay.setActionBar(`§c冷却中... (${remainingSeconds}s)`);
            return;
        }
    }

    cooldownMap.set(player.id, currentTick + COOLDOWN_TIME);

    system.run(() => {
        executeDashSlash(player);
    });
});

/**
 * 超高速突進と発動前スピード（慣性）復元ロジック
 */
function executeDashSlash(player) {
    // プレイヤーの見ている方向を取得
    const viewVector = (typeof player.getViewDirection === "function") 
        ? player.getViewDirection() 
        : player.viewDirection;
    
    if (!viewVector) return;

    // 【新機能：発動前のスピードを完全に記憶する】
    // エリトラ滑空中の爆速や、ダッシュ時の速度ベクトルをそのまま変数に保存します
    let savedVelocity = { x: 0, y: 0, z: 0 };
    try {
        const currentVelocity = player.getVelocity();
        if (currentVelocity) {
            savedVelocity = {
                x: currentVelocity.x,
                y: currentVelocity.y,
                z: currentVelocity.z
            };
        }
    } catch (e) {
        // getVelocityがサポートされていない古いバージョンの場合の安全策
        savedVelocity = { x: viewVector.x * 1.5, y: viewVector.y * 1.5, z: viewVector.z * 1.5 };
    }

    // テキスト表示
    player.onScreenDisplay.setActionBar("§b§l【死の暴嵐・刹那の刃】");

    // アニメーションの再生
    try {
        player.playAnimation(PLAY_ANIMATION, { stopExpression: "query.any_animation_finished" });
    } catch (e) {}

    // 1フレームあたりの移動量を計算
    const moveX = (viewVector.x * DASH_SPEED) / DASH_DURATION;
    let moveY = (viewVector.y * DASH_SPEED) / DASH_DURATION;
    if (moveY < 0) moveY *= 0.5; 
    const moveZ = (viewVector.z * DASH_SPEED) / DASH_DURATION;

    let ticks = 0;

    // 指定したフレーム数の間、突進と攻撃を繰り返すタイマー
    const intervalId = system.runInterval(() => {
        // 生存チェック
        if (!player || player.getComponent("health")?.currentValue <= 0) {
            system.clearRun(intervalId);
            return;
        }

        const currentPos = player.location;
        let nextX = currentPos.x + moveX;
        let nextY = currentPos.y + moveY;
        let nextZ = currentPos.z + moveZ;

        // 【床埋まり対策】
        try {
            const checkBlock = player.dimension.getBlock({ x: nextX, y: Math.floor(nextY), z: nextZ });
            if (checkBlock && !checkBlock.isAir && checkBlock.typeId !== "minecraft:water") {
                nextY = Math.floor(nextY) + 1.1; 
            }
        } catch(e) {}

        // 瞬間テレポート移動（壁抜け防止）
        try {
            player.teleport({ x: nextX, y: nextY, z: nextZ }, { checkForBlocks: true });
        } catch (e) {
            try {
                player.teleport({ x: currentPos.x, y: currentPos.y + 0.5, z: currentPos.z });
            } catch(err) {}
        }

        // 演出用パーティクル
        const pos = player.location;
        player.dimension.spawnParticle("minecraft:critical_hit_particle", { x: pos.x, y: pos.y + 1, z: pos.z });
        player.dimension.spawnParticle("minecraft:knockback_roar_particle", { x: pos.x, y: pos.y + 0.5, z: pos.z });
        player.dimension.spawnParticle("minecraft:sculk_soul_particle", { x: pos.x, y: pos.y + 1, z: pos.z });

        // 進路上の生命を切り刻む（範囲攻撃判定）
        const targets = player.dimension.getEntities({
            location: player.location,
            maxDistance: DAMAGE_RADIUS,
            excludeTypes: ["minecraft:player", "minecraft:item"] 
        });

        for (const target of targets) {
            if (target && target.getComponent("health")?.currentValue > 0) {
                try {
                    target.applyDamage(DAMAGE_AMOUNT, {
                        damagingEntity: player,
                        cause: "entityAttack"
                    });
                    player.dimension.spawnParticle("minecraft:large_explosion", target.location);
                } catch (e) {
                    player.dimension.runCommand(`damage @e[id="${target.id}"] ${DAMAGE_AMOUNT} entity_attack entity "${player.nameTag}"`);
                }
            }
        }

        ticks++;
        if (ticks >= DASH_DURATION) {
            system.clearRun(intervalId);

            // 【新機能：突進が終わった瞬間に、発動前のスピードをそのまま叩き込む】
            // テレポートによって0にリセットされた速度を、保存しておいた元の速度へ強制復元します
            // もし「突進の勢いを少し上乗せしたい」場合は、savedVelocity.x * 1.2 のように倍率をかけることも可能です
            try {
                player.setVelocity({
                    x: savedVelocity.x,
                    y: savedVelocity.y + 0.1, // 落下防止にほんの少しだけ上方向の補正
                    z: savedVelocity.z
                });
            } catch(e) {}
        }
    }, 1);
}



// プレイヤーがリスポーン（復活）した瞬間を検知するイベント
world.afterEvents.playerSpawn.subscribe((event) => {
    // initialSpawnがfalseの時＝死亡後のリスポーン時のみ処理する
    if (event.initialSpawn) return;

    const player = event.player;
    if (!player) return;

    // リスポーン直後は一瞬無敵状態になったり処理が同期しないことがあるため、1チック後に安全に実行
    system.run(() => {
        // isValid()のエラー対策：存在チェック
        if (!player) return;

        const pName = player.nameTag;
        const dimension = player.dimension;

        // 1. 【タグ付与】エラーを起こさない安全な方法で「hub」タグを付与
        try {
            // hasTag が使えない環境を考慮し、各種判定方法を試す
            let hasHubTag = false;
            
            if (typeof player.hasTag === "function") {
                hasHubTag = player.hasTag("hub");
            } else if (typeof player.getTags === "function") {
                hasHubTag = player.getTags().includes("hub");
            } else if (player.tags && typeof player.tags.includes === "function") {
                hasHubTag = player.tags.includes("hub");
            }

            // タグを持っていなければ付与
            if (!hasHubTag) {
                if (typeof player.addTag === "function") {
                    player.addTag("hub");
                } else {
                    dimension.runCommand(`tag "${pName}" add hub`);
                }
            }
        } catch (e) {
            // 万が一スクリプト側で全滅した場合はコマンドで強制付与
            dimension.runCommand(`tag "${pName}" add hub`);
        }

        // 2. 【HPを半分に減らす】
        try {
            const healthComponent = player.getComponent("health");
            if (healthComponent) {
                // 最大体力の半分を計算して現在のHPに設定
                const maxHealth = healthComponent.effectiveMax ?? 20;
                const halfHealth = Math.floor(maxHealth / 2);
                healthComponent.setCurrentValue(halfHealth);
            }
        } catch(e) {}

        // 3. 【満腹度・隠し満腹度の調整】
        try {
            const hungerComponent = player.getComponent("hunger");
            if (hungerComponent) {
                hungerComponent.currentValue = 2; // 満腹度を2（肉アイコン1個分）にする
                // 隠し満腹度（saturation）はプロパティがあれば0にリセット
                hungerComponent.saturation = 0;
            }
        } catch(e) {}

        // 4. 【ステータス効果（デバフ）の付与】
        // runCommandを使って確実かつ正確にエフェクトを付与（20 ticks = 1秒）
        try {
            // 盲目: 30秒 (レベル1)
            dimension.runCommand(`effect "${pName}" blindness 5 0 true`);

            // 弱体化: 1分 (60秒) レベル2 (コマンド上は1を指定)
            dimension.runCommand(`effect "${pName}" weakness 30 1 true`);

            // 採掘速度低下: 1分 (60秒) レベル2 (コマンド上は1を指定)
            dimension.runCommand(`effect "${pName}" mining_fatigue 30 1 true`);

            // 移動速度低下: 1分 (60秒) レベル2 (コマンド上は1を指定)
            dimension.runCommand(`effect "${pName}" slowness 30 1 true`);
        } catch(e) {}

        // 通知メッセージ
        player.sendMessage("§c死亡ペナルティにより、能力が著しく低下し『hub』に指定されました。");
    });
});







// エリア1（プラス座標）の設定
const AREA1_MIN = { x: 3, y: 62, z: 29 };
const AREA1_MAX = { x: 8, y: 67, z: 35 };

// エリア2（マイナス座標）の設定
const AREA2_MIN = { x: -8, y: 62, z: 29 };
const AREA2_MAX = { x: -3, y: 67, z: 35 };

// プレイヤーが現在どちらのエリアにいるかを管理するマップ
const playerAreaTracker = new Map();

// 20ティック（1秒）ごとに全プレイヤーの位置をチェック
system.runInterval(() => {
    const allPlayers = world.getAllPlayers();
    const currentTrackingIds = [];

    for (const player of allPlayers) {
        const playerId = player.id;
        if (player.dimension.id !== "minecraft:overworld") continue;
        const pos = player.location;

        const isInsideArea1 = 
            pos.x >= AREA1_MIN.x && pos.x <= AREA1_MAX.x &&
            pos.y >= AREA1_MIN.y && pos.y <= AREA1_MAX.y &&
            pos.z >= AREA1_MIN.z && pos.z <= AREA1_MAX.z;

        const isInsideArea2 = 
            pos.x >= AREA2_MIN.x && pos.x <= AREA2_MAX.x &&
            pos.y >= AREA2_MIN.y && pos.y <= AREA2_MAX.y &&
            pos.z >= AREA2_MIN.z && pos.z <= AREA2_MAX.z;

        let currentArea = null;
        if (isInsideArea1) currentArea = "area1";
        else if (isInsideArea2) currentArea = "area2";

        if (currentArea) {
            currentTrackingIds.push(playerId);
            const previousArea = playerAreaTracker.get(playerId);

            if (previousArea !== currentArea) {
                playerAreaTracker.set(playerId, currentArea);
                if (!player.hasTag("warparea")) {
                    player.addTag("warparea");
                }

                if (currentArea === "area1") {
                    player.sendMessage("§g§lカジノワープエリアに入りました。");
                    player.runCommand("casino");
                    player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1");
                } else if (currentArea === "area2") {
                    player.sendMessage("§a§l資源ワープエリアに入りました。");
                    player.runCommand("shigen");
                    player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1");
                }
            }
        }
    }

    // エリアから退出した時の処理
    for (const [playerId, savedArea] of playerAreaTracker.entries()) {
        if (!currentTrackingIds.includes(playerId)) {
            playerAreaTracker.delete(playerId);
            const player = world.getAllPlayers().find(p => p.id === playerId);
            if (player && player.isValid) {
                if (player.hasTag("warparea")) {
                    player.removeTag("warparea");
                }
                if (savedArea === "area1") {
                    player.sendMessage("§cカジノワープエリアから出ました。");
                } else if (savedArea === "area2") {
                    player.sendMessage("§c資源ワープエリアから出ました。");
                }
            }
        }
    }
}, 1);




// ==========================================
// 設定
// ==========================================

const TARGET_ITEM_ID = "haruneko:momiji_ougi";

const LEAF_PARTICLE = "minecraft:cherry_leaves_particle"; // 桜の葉になってます。必要に応じて変更してください

// 右クリック攻撃
const RIGHT_CLICK_INTERVAL = 1; // tick
const RIGHT_CLICK_RANGE = 20; // 攻撃範囲
const RIGHT_CLICK_MIN_RANGE = 1;
const RIGHT_CLICK_RADIUS = 1.5;
const RIGHT_CLICK_DAMAGE = 5; // ダメージ

// コンボ攻撃
const COMBO_RESET_TIME = 1500; // ms
const COMBO_DAMAGE = [2, 5, 20]; // 1回目, 2回目, 3回目
const FINISHER_KNOCKBACK = 5.0; // 3回目のノックバックの強さ

// ==========================================
// プレイヤーごとの状態
// ==========================================

// player.id → system.runInterval() のID
const activeRightClickTasks = new Map();

// player.id → { count, lastHitTime }
const comboTracker = new Map();


// ==========================================
// 右クリック処理停止
// ==========================================

function stopRightClick(player) {
    if (!player) return;

    const taskId = activeRightClickTasks.get(player.id);

    if (taskId !== undefined) {
        system.clearRun(taskId);
        activeRightClickTasks.delete(player.id);
    }

    player.removeEffect("slowness");
}


// ==========================================
// 右クリック攻撃
// ==========================================

world.afterEvents.itemStartUse.subscribe((event) => {
    const { source: player, itemStack } = event;

    if (itemStack.typeId !== TARGET_ITEM_ID) return;

    stopRightClick(player);

    const intervalId = system.runInterval(() => {

        player.addEffect("slowness", 10, {
            amplifier: 2,
            showParticles: false
        });

        const viewVector = player.getViewDirection();
        const headLocation = player.getHeadLocation();

        // ------------------------------------------
        // パーティクル表示
        // ------------------------------------------

        for (
            let distance = 2;
            distance <= RIGHT_CLICK_RANGE;
            distance += 2
        ) {
            const particleLocation = {
                x: headLocation.x + viewVector.x * distance,
                y: headLocation.y + viewVector.y * distance,
                z: headLocation.z + viewVector.z * distance
            };

            player.dimension.spawnParticle(
                LEAF_PARTICLE,
                particleLocation
            );
        }

        // ------------------------------------------
        // 攻撃対象の候補を取得
        // ------------------------------------------

        const candidates = player.dimension.getEntities({
            location: headLocation,
            maxDistance: RIGHT_CLICK_RANGE,
            excludeTypes: ["minecraft:player"],
            families: ["mob"]
        });

        // ------------------------------------------
        // 視線上にいるMobだけを攻撃
        // ------------------------------------------

        for (const entity of candidates) {
            if (!entity.isValid) continue;

            const toEntity = {
                x: entity.location.x - headLocation.x,
                y: entity.location.y - headLocation.y,
                z: entity.location.z - headLocation.z
            };

            const forwardDistance =
                toEntity.x * viewVector.x +
                toEntity.y * viewVector.y +
                toEntity.z * viewVector.z;

            if (
                forwardDistance < RIGHT_CLICK_MIN_RANGE ||
                forwardDistance > RIGHT_CLICK_RANGE
            ) {
                continue;
            }

            const distanceFromRaySquared =
                (
                    toEntity.x * toEntity.x +
                    toEntity.y * toEntity.y +
                    toEntity.z * toEntity.z
                ) -
                (forwardDistance * forwardDistance);

            if (distanceFromRaySquared >= RIGHT_CLICK_RADIUS ** 2) {
                continue;
            }

            const health = entity.getComponent("minecraft:health");

            if (!health) continue;

            entity.applyDamage(RIGHT_CLICK_DAMAGE, {
                cause: EntityDamageCause.entityAttack,
                damager: player
            });
        }
    }, RIGHT_CLICK_INTERVAL);

    activeRightClickTasks.set(player.id, intervalId);
});


// ==========================================
// 右クリック終了
// ==========================================

world.afterEvents.itemStopUse.subscribe((event) => {
    stopRightClick(event.source);
});

world.afterEvents.itemReleaseUse.subscribe((event) => {
    stopRightClick(event.source);
});


// ==========================================
// 左クリック：3段コンボ攻撃
// ==========================================

world.afterEvents.entityHitEntity.subscribe((event) => {
    const {
        hitEntity,
        damagingEntity: player
    } = event;

    if (!player || player.typeId !== "minecraft:player") return;

    // ------------------------------------------
    // メインハンドのアイテムを確認
    // ------------------------------------------

    const equipment = player.getComponent(
        EntityComponentTypes.Equippable
    );

    const mainHand = equipment?.getEquipment("Mainhand");

    if (mainHand?.typeId !== TARGET_ITEM_ID) return;

    // ------------------------------------------
    // コンボ状態を取得
    // ------------------------------------------

    const now = Date.now();

    const comboData =
        comboTracker.get(player.id) ?? {
            count: 0,
            lastHitTime: 0
        };

    if (now - comboData.lastHitTime > COMBO_RESET_TIME) {
        comboData.count = 0;
    }

    // 1 → 2 → 3 → 1 → ...
    comboData.count =
        (comboData.count % COMBO_DAMAGE.length) + 1;

    comboData.lastHitTime = now;

    comboTracker.set(player.id, comboData);

    // ------------------------------------------
    // コンボ段数に応じた攻撃
    // ------------------------------------------

    switch (comboData.count) {

        case 1:
            player.sendMessage("§a[1段目]§r 通常攻撃！");
            hitEntity.applyDamage(COMBO_DAMAGE[0]);
            break;

        case 2:
            player.sendMessage("§e[2段目]§r 連続攻撃！");
            hitEntity.applyDamage(COMBO_DAMAGE[1]);
            break;

        case 3:
            player.sendMessage("§c[3段目]§r フィニッシュブレイク！");

            hitEntity.applyDamage(COMBO_DAMAGE[2]);

            const viewVector = player.getViewDirection();

            hitEntity.applyKnockback(
                viewVector,
                FINISHER_KNOCKBACK
            );

            comboData.count = 0;
            break;
    }
});















// ============================================================
// 📁 【完全ステルス】一般客の画面表示バグを100%根絶した極秘ログシステム
// ============================================================

let memoryWatchLogs = [];
let isPrintingWatchLog = false; // ログ出力中の自傷ループ防止フラグ

// 日本時間を取得する関数
function getFormattedTime() {
    const d = new Date();
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstDate = new Date(d.getTime() + jstOffset);
    
    const year = jstDate.getUTCFullYear();
    const month = String(jstDate.getUTCMonth() + 1).padStart(2, '0');
    const date = String(jstDate.getUTCDate()).padStart(2, '0');
    const hours = String(jstDate.getUTCHours()).padStart(2, '0');
    const minutes = String(jstDate.getUTCMinutes()).padStart(2, '0');
    const seconds = String(jstDate.getUTCSeconds()).padStart(2, '0');
    
    return `${year}-${month}-${date} ${hours}:${minutes}:${seconds}`;
}

// ログをメモリに保存する統合関数（★console.warnを完全撤去したため、一般客の画面には絶対に流れません！）
function saveToMemoryLog(logType, targetName, rawMessage) {
    try {
        // 過去ログ出力中の文字は絶対に自傷上書きしない
        if (isPrintingWatchLog) return;

        const timeStr = getFormattedTime();
        
        // ログ画面自体の再回収を防ぐディフェンスライン
        const cleanMsgForCheck = rawMessage.replace(/§./g, "");
        if (cleanMsgForCheck.includes("過去の監視ログ") || cleanMsgForConsole.includes("[CHAT]") || cleanMsgForConsole.includes("[SYSTEM]") || cleanMsgForConsole.includes("[TELL]")) {
            if (logType === "SYSTEM" && targetName.startsWith("To: ")) return;
        }

        // ゲーム内表示用には「rawMessage（元の色コード付きの文字）」をそのまま使用する！
        let typeColor = "§a"; // チャットは緑
        if (logType === "SYSTEM") typeColor = "§6"; // システムは金
        if (logType === "TELL") typeColor = "§d"; // 内緒話は紫

        const gameLine = `§8[${timeStr}] ${typeColor}[${logType}]§7[${targetName}] §r${rawMessage}`;

        // 過去ログ配列へ蓄積（最大100件）
        memoryWatchLogs.push(gameLine);
        if (memoryWatchLogs.length > 100) {
            memoryWatchLogs.shift();
        }
    } catch (e) {}
}

// スロットのsendMessage呼び出しをリアルタイムで完全検知（強制フック）
system.runInterval(() => {
    try {
        const allPlayers = world.getAllPlayers();
        for (const player of allPlayers) {
            if (player && !player._watchHooked) {
                const originalPlayerSend = player.sendMessage;
                player.sendMessage = function(message) {
                    originalPlayerSend.apply(this, [message]);
                    try {
                        saveToMemoryLog("SYSTEM", player.name, message);
                    } catch (e) {}
                };
                player._watchHooked = true;
            }
        }

        if (world && world.sendMessage && !world._watchHooked) {
            const originalWorldSend = world.sendMessage;
            world.sendMessage = function(message) {
                originalWorldSend.apply(this, [message]);
                try {
                    saveToMemoryLog("SYSTEM", "ALL_PLAYERS", message);
                } catch (e) {}
            };
            world._watchHooked = true;
        }
    } catch (e) {}
}, 10);

// 通常チャット ＆ 内緒話コマンド（/tell等）の完全統合検知
world.afterEvents.chatSend.subscribe((eventData) => {
    try {
        const sender = eventData.sender;
        const message = eventData.message;

        if (message === "コマンド一覧") {
            sender.sendMessage("§e==== 📜 カジノコマンド一覧 ====\n§f・/scriptevent watch:log\n§e===========================");
            return;
        }

        if (message.startsWith("/tell ") || message.startsWith("/w ") || message.startsWith("/msg ")) {
            saveToMemoryLog("TELL", sender.name, message);
        } else {
            saveToMemoryLog("CHAT", sender.name, message);
        }
    } catch (e) {}
});

// ============================================================
// 【3】管理者専用：ゲーム内から「/scriptevent watch:log」で過去100件を一括呼び出し
// ============================================================
system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id === "watch:log") {
        const sourceEntity = event.sourceEntity;
        
        if (sourceEntity && sourceEntity.typeId === "minecraft:player") {
            if (memoryWatchLogs.length === 0) {
                sourceEntity.sendMessage(`§c[監視システム] 現在、過去ログは1件も蓄積されていません。`);
                return;
            }

            // 出力バリアを展開（自傷ループ防止）
            isPrintingWatchLog = true;

            sourceEntity.sendMessage(`§e============== 💾 過去の監視ログ（直近最大100件） ==============`);
            for (const logText of memoryWatchLogs) {
                sourceEntity.sendMessage(logText);
            }
            sourceEntity.sendMessage(`§e========================================================================`);

            // バリア解除
            isPrintingWatchLog = false;
        }
    }
});







// ============================================================
// 🎃 【バニラ100%適合】二大使い魔（カボチャ＆ゾンビ頭）完全実体化システム
// ============================================================

const scytheSpawnState = new Map();

// 同期レート「1（0.05秒）」で完全固定してループ管理
system.runInterval(() => {
    try {
        const players = world.getAllPlayers();
        for (const player of players) {
            const inventory = player.getComponent("minecraft:inventory");
            if (!inventory || !inventory.container) continue;

            const item = inventory.container.getItem(player.selectedSlotIndex);
            const pName = player.name;

            // ----------------------------------------------------
            // ★ 手に「haruneko:halloween_scythe」を持っている場合
            // ----------------------------------------------------
            if (item && item.typeId === "haruneko:halloween_scythe") {
                
                if (!scytheSpawnState.has(pName)) {
                    scytheSpawnState.set(pName, false);
                }

                const endName = `End_${pName}`;
                const halName = `Hal_${pName}`;

                if (scytheSpawnState.get(pName) === false) {
                    // 1. 【End眷属】の召喚 ＆ 初期透明化
                    player.runCommand(`summon armor_stand "${endName}" ~ ~-5 ~`);
                    player.runCommand(`effect @s[name="${endName}"] invisibility 9999 0 true`);
                    
                    // 2. 【Hal眷属】の召喚 ＆ 初期透明化
                    player.runCommand(`summon armor_stand "${halName}" ~ ~-5 ~`);
                    player.runCommand(`effect @s[name="${halName}"] invisibility 9999 0 true`);

                    // ★時間差フック：サーバーのエラーを完全に回避し、確実にグラフィックが存在する公式生首を被せる！
                    system.runTimeout(() => {
                        try {
                            // 左肩のEndに「くり抜かれた普通のカボチャ」を確実に装備！ [1.1, 1.2]
                            player.runCommand(`replaceitem entity @e[name="${endName}"] slot.armor.head 0 carved_pumpkin`);
                            player.runCommand(`tag @e[name="${endName}"] add hub`);
                            // 右肩のHalに「ゾンビの頭(skull 2)」を確実に装備！ [1.1, 1.2]
                            player.runCommand(`replaceitem entity @e[name="${halName}"] slot.armor.head 0 skull 2`);
                            player.runCommand(`tag @e[name="${halName}"] add hub`);
                            
                            // 2体とも体に改めて透明化を上書きして鉄壁の隠密化
                            player.runCommand(`effect @e[name="${endName}"] invisibility 9999 0 true`);
                            player.runCommand(`effect @e[name="${halName}"] invisibility 9999 0 true`);
                        } catch(e) {}
                    }, 2); // 2ティック（0.1秒）の遅延で不発を根絶

                    scytheSpawnState.set(pName, true);
                }
                // 1. あなたの周囲7マス以内に敵が「いる（true）」か「いない（false）」かを1行で直接判定して変数に入れる！
                const isEnemyNearby = player.dimension.getEntities({ location: player.location, maxDistance: 10, excludeTypes: ["minecraft:player", "minecraft:armor_stand"] }).length > 0;
                // 2. この変数「isEnemyNearby」をそのまま使って、いつものように分岐（if文）を書くだけ！
                if (isEnemyNearby) {
                    player.runCommand(`execute at @n[type=!arrow,type=!player,type=!armor_stand,tag=!hub,type=!item] run tp @e[name="End_${pName}"] ~ ~2 ~ ~ ~ true`);
                    player.runCommand(`execute at @e[name="End_${pName}"] run damage @n[type=!player,type=!armor_stand,tag=!hub,r=10] 3`)
                    player.runCommand(`execute at @n[type=!arrow,type=!player,type=!armor_stand,tag=!hub,type=!item] run tp @e[name="Hal_${pName}"] ~ ~1 ~ ~ ~ true`);
                    player.runCommand(`execute at @e[name="Hal_${pName}"] run damage @n[type=!player,type=!armor_stand,tag=!hub,r=10] 3`)
                    system.runTimeout(() => {
                    // 【近くに敵がいる時：カボチャのtp固定を外して自由に動かすコード】
                    player.runCommand(`execute at @n[type=!player,type=!armor_stand,tag=!hub,type=!item] run tp @e[name="End_${pName}"] ~ ~2 ~ ~ ~ true`);
                    player.runCommand(`execute at @e[name="End_${pName}"] run damage @n[type=!player,type=!armor_stand,tag=!hub,r=10] 3`)
                    player.runCommand(`execute at @n[type=!player,type=!armor_stand,tag=!hub,type=!item] run tp @e[name="Hal_${pName}"] ~ ~1 ~ ~ ~ true`);
                    player.runCommand(`execute at @e[name="Hal_${pName}"] run damage @n[type=!player,type=!armor_stand,tag=!hub,r=10] 3`)
                }, 20);
                } else {
                    // 【敵がいない時：カボチャをテレポートで左肩の位置に戻して固定するコード】
                    player.runCommand(`execute at @s run tp @e[name="End_${pName}"] ^-0.8 ^1.2 ^-0.8 facing @p true`);
                    player.runCommand(`execute at @s run tp @e[name="Hal_${pName}"] ^0.8 ^1.2 ^-0.8 facing @p true`);
                }
            }
            // ----------------------------------------------------
            // ★ 手から離した瞬間：一瞬で地の底へ消し飛ばしてから安全に消滅
            // ----------------------------------------------------
            else {
                if (scytheSpawnState.has(pName) && scytheSpawnState.get(pName) === true) {
                    player.runCommand(`execute at @e[name="End_${pName}"] as @e[name="End_${pName}"] run execute if entity @s[hasitem={location=slot.weapon.mainhand,slot=0,item=haruneko:halloween_scythe}] run give @p haruneko:halloween_scythe`)
                    player.runCommand(`execute at @e[name="Hal_${pName}"] as @e[name="Hal_${pName}"] run execute if entity @s[hasitem={location=slot.weapon.mainhand,slot=0,item=haruneko:halloween_scythe}] run give @p haruneko:halloween_scythe`)
                    player.runCommand(`tp @e[name="End_${pName}"] ~ -100 ~`);
                    player.runCommand(`tp @e[name="Hal_${pName}"] ~ -100 ~`);
                    player.runCommand(`kill @e[name="End_${pName}"]`);
                    player.runCommand(`kill @e[name="Hal_${pName}"]`);
                    
                    scytheSpawnState.set(pName, false);
                }
            }
        }
    } catch (e) {}
}, 1);


// ============================================================
// 🍁 【超激レア泥】ポプラの葉から 1/10000 で「もみじ扇」ドロップシステム（タイトル演出付）
// ============================================================

world.afterEvents.playerBreakBlock.subscribe((eventData) => {
    try {
        const brokenBlock = eventData.brokenBlockPermutation; 
        const blockId = brokenBlock.type.id; 
        const location = eventData.block.location; 
        const dimension = world.getDimension(eventData.dimension.id); 

        // 1. 全てのポプラの葉っぱ（類）をまとめて検知
        if (blockId.includes("poplar_leaves")) {
            
            // 2. 確率計算（1/10000）
            const dropChance = Math.floor(Math.random() * 10000) + 1;

            // 3. 見事「1」を引き当てたらドロップ確定！
            if (dropChance === 1) {
                const pName = eventData.player ? eventData.player.name : "未知のプレイヤー";

                // 伝説の「もみじ扇」を座標にスポーン
                dimension.spawnItem(new ItemStack("haruneko:momiji_ougi", 1), {
                    x: location.x + 0.5,
                    y: location.y + 0.5,
                    z: location.z + 0.5
                });

                // 🔔 管理者の隠密ログシステムへ自動セーブ
                if (typeof saveToMemoryLog === "function") {
                    saveToMemoryLog("SYSTEM", "WORLD_EVENT", `🎉 【奇跡！】${pName} がポプラの葉から§6§l【万秋の神扇】もみじの扇を掘り当てました！`);
                }

                // 📢 ワールド全体へのチャット通知
                world.sendMessage(`§e§l【💥 奇跡のドロップ！！】 §aプレイヤー §b${pName}§a が、紅葉の木から伝説の §6§l【万秋の神扇】もみじの扇§a を掘り当てました！！！ (確率: 1/10000)`);
                dimension.runCommand(`playsound random.levelup @a ${location.x} ${location.y} ${location.z} 1 0.5`);

                // ============================================================
                // 🎬 ★【追加機能】ワールド全体のプレイヤーの画面に大迫力タイトル表示！
                // ============================================================
                // タイトルのフェードイン(10)、表示時間(100ticks＝5秒)、フェードアウト(20)を設定
                dimension.runCommand(`title @a times 10 100 20`);
                // 画面中央にド派手なメインタイトル
                dimension.runCommand(`title @a title §e§l★ 奇跡の 1/10000 ドロップ ★`);
                // その真下に幸運の主の名前を刻むサブタイトル
                dimension.runCommand(`title @a subtitle §b${pName} §fが §6§l【万秋の神扇】もみじの扇 §fを掘り当てた！`);
            }
        }
    } catch (e) {}
});



system.runInterval(() => {
    // 1. 'money_view' スコアボードを取得
    const objective = world.scoreboard.getObjective("money_view");
    if (!objective) return;

    // 2. すべてのスコアを取得して並び替え
    const participants = objective.getParticipants();
    const leaderboard = participants
        .map(participant => {
            return {
                name: participant.displayName,
                score: objective.getScore(participant)
            };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);

    // 3. ランキングのテキストを構築
    let text = "§e§l🏆 所持金ランキング TOP10 🏆§r\n";
    
    if (leaderboard.length === 0) {
        text += "§7データがありません§r\n";
    } else {
        leaderboard.forEach((player, index) => {
            const rank = index + 1;
            let color = "§7";
            if (rank === 1) color = "§6§l";      // 1位: 金色・太字
            else if (rank === 2) color = "§e§l"; // 2位: 黄色・太字
            else if (rank === 3) color = "§e";    // 3位: 黄色

            text += `${color}[${rank}位] §f${player.name} §a${player.score}円§r\n`;
        });
    }
    
    text += "§7------------------------§r";

    // 4. 【修正】'haruneko:text' かつ 'money_top' タグがついているエンティティのみに絞り込む
    const allEntities = world.getDimension("overworld").getEntities();
    const targetRankings = allEntities.filter(entity => 
        entity.typeId === "haruneko:text" && entity.hasTag("money_top")
    );

    // 対象の看板だけにテキストを書き込み
    for (const entity of targetRankings) {
        entity.nameTag = text;
    }
}, 20); // 1秒ごとに更新

// プレイ時間ランキングを「日・時間・分・秒」に変換して表示する処理
system.runInterval(() => {
    // 1. 'play_timer_view' スコアボードを取得
    const objective = world.scoreboard.getObjective("play_timer_view");
    if (!objective) return;

    // 2. すべてのスコアを取得して並び替え
    const participants = objective.getParticipants();
    const leaderboard = participants
        .map(participant => {
            return {
                name: participant.displayName,
                score: objective.getScore(participant) ?? 0
            };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);

    // 💡 スコア（秒数）を「日・時間・分・秒」に変換する関数
    function formatPlayTime(totalSeconds) {
        if (totalSeconds < 60) {
            return `${totalSeconds}秒`;
        } else if (totalSeconds < 3600) {
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;
            return `${minutes}分${seconds}秒`;
        } else if (totalSeconds < 86400) {
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            return `${hours}時間${minutes}分`;
        } else {
            const days = Math.floor(totalSeconds / 86400); // 1日 = 86400秒
            const hours = Math.floor((totalSeconds % 86400) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            return `${days}日${hours}時間${minutes}分`;
        }
    }

    // 3. ランキングのテキストを構築
    let text = "§e§l🏆 プレイ時間ランキングTOP10 🏆§r\n";
    
    if (leaderboard.length === 0) {
        text += "§7データがありません§r\n";
    } else {
        leaderboard.forEach((player, index) => {
            const rank = index + 1;
            let color = "§7";
            if (rank === 1) color = "§6§l";      // 1位: 金色・太字
            else if (rank === 2) color = "§e§l"; // 2位: 黄色・太字
            else if (rank === 3) color = "§e";   // 3位: 黄色

            const formattedTime = formatPlayTime(player.score);
            text += `${color}[${rank}位] §f${player.name} §a${formattedTime}§r\n`;
        });
    }
    
    text += "§7------------------------§r";

    // 4. 対象エンティティの取得と反映
    const allEntities = world.getDimension("overworld").getEntities();
    const targetRankings = allEntities.filter(entity => 
        entity.typeId === "haruneko:text" && entity.hasTag("play_timer_top")
    );

    for (const entity of targetRankings) {
        entity.nameTag = text;
    }
}, 20);
// 💡 秒数を「〇日〇時間〇分」などに変換する関数
function formatPlayTime(totalSeconds) {
    if (totalSeconds < 60) {
        return `${totalSeconds}秒`;
    } else if (totalSeconds < 3600) {
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${minutes}分${seconds}秒`;
    } else if (totalSeconds < 86400) {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        return `${hours}時間${minutes}分`;
    } else {
        const days = Math.floor(totalSeconds / 86400); // 1日 = 86400秒
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        return `${days}日${hours}時間${minutes}分`;
    }
}


system.runInterval(() => {
    // 同時に処理したい範囲（エリア）
    const targetAreas = [
        { // エリア1（カジノ・ロビー周辺など）
            minX: -289, maxX: -72,
            minY: 56,   maxY: 103,
            minZ: 263,  maxZ: 500
        },
        { // エリア2（広範囲）
            minX: -100, maxX: 100,
            minY: -64,  maxY: 320,
            minZ: -100, maxZ: 100
        }
    ];

    const allEntities = world.getDimension("overworld").getEntities();
    let count = 0;

    allEntities.forEach(entity => {
        const pos = entity.location;

        // いずれかのエリアの範囲内にいるかチェック
        const isInTargetArea = targetAreas.some(area => {
            return (
                pos.x >= area.minX && pos.x <= area.maxX &&
                pos.y >= area.minY && pos.y <= area.maxY &&
                pos.z >= area.minZ && pos.z <= area.maxZ
            );
        });

        // 範囲内にいる場合のみ処理
        if (isInTargetArea) {
            // 【絶対安全ガード】除外するものを指定
            const isPlayer = entity.typeId === "minecraft:player";
            const hasHubTag = entity.hasTag("hub");
            const isDroppedItem = entity.typeId === "minecraft:item";
            
            // ★【追加】プレイヤーのショップ看板（haruneko:text）なら絶対に消さない
            const isShopText = entity.typeId === "haruneko:text";
            const isslotentity = entity.typeId === "haruneko:slotentity";
            const isArmorStand = entity.typeId === "minecraft:armor_stand";
            const isbench = entity.typeId === "haruneko:bench";

            // 上記のどれにも当てはまらない場合のみ消去
            if (!isPlayer && !hasHubTag && !isDroppedItem && !isShopText && !isslotentity && !isArmorStand && !isbench)  {
                entity.remove();
                count++;
            }
        }
    });

    // 英語のシステムログで結果を出力
    //console.warn(`[System] Casino & Hub entities successfully cleared. (Total: ${count} entities removed / Shop texts protected)`);
}, 1); // リロードから2秒後に実行

// アイテムが落ちてからの経過時間を記録するマップ
const itemTimerMap = new Map();

// 1秒ごと（20ティックごと）に床のアイテムを監視・カウント
system.runInterval(() => {
    // ワールド内のすべてのドロップアイテム（床に落ちているアイテム）を取得
    const items = world.getDimension("overworld").getEntities({ type: "minecraft:item" });
    const currentItemIds = new Set();

    for (const item of items) {
        // エンティティ固有の一意のID（id）を取得
        const itemId = item.id;
        currentItemIds.add(itemId);

        // まだマップに登録されていない（落ちたばかりの）アイテムなら初期化
        if (!itemTimerMap.has(itemId)) {
            itemTimerMap.set(itemId, 0);
        }

        // 経過時間を1秒加算
        let elapsedSeconds = itemTimerMap.get(itemId) + 1;
        itemTimerMap.set(itemId, elapsedSeconds);

        // ★【設定】60秒（1分）以上経過していたら消去
        if (elapsedSeconds >= 60) {
            item.remove(); // アイテムを完全に消滅させる
            itemTimerMap.delete(itemId); // マップから削除
        }
    }

    // すでに拾われたり、別の理由で消えたアイテムのデータをマップから掃除（メモリ対策）
    for (const cachedId of itemTimerMap.keys()) {
        if (!currentItemIds.has(cachedId)) {
            itemTimerMap.delete(cachedId);
        }
    }
}, 20); // 20 ticks = 1秒ごとに実行




























// ====================================================================
//  🏹 【完全安全・give方式】ハンター（討伐職）固有能力システム
// ====================================================================
server.world.afterEvents.entityDie.subscribe(ev => {
    const damageSource = ev.damageSource;
    const attacker = damageSource.damagingEntity;

    // 攻撃者がプレイヤーであり、かつハンターの職業タグ「job_hunter」を持っている場合のみ処理
    if (!attacker || attacker.typeId !== "minecraft:player" || !attacker.hasTag("job_hunter")) return;

    const deadEntity = ev.deadEntity;
    const deadTypeId = deadEntity.typeId;

    // ----------------------------------------------------------------
    // 1. 【強さ連動】倒したMobの種類に応じて、加算するXPの量を動的に決定！
    // ----------------------------------------------------------------
    let gainXp = 2; // デフォルト（動物など）

    // 雑魚・一般モンスター (XP: 5)
    if (deadTypeId === "minecraft:zombie" || deadTypeId === "minecraft:skeleton" || deadTypeId === "minecraft:spider" || deadTypeId === "minecraft:creeper" || deadTypeId === "minecraft:slime") {
        gainXp = 5;
    }
    // 中堅・厄介なモンスター (XP: 15)
    else if (deadTypeId === "minecraft:enderman" || deadTypeId === "minecraft:witch" || deadTypeId === "minecraft:blaze" || deadTypeId === "minecraft:ghast" || deadTypeId === "minecraft:piglin_brute") {
        gainXp = 15;
    }
    // ボス・超強敵モンスター (XP: 150)
    else if (deadTypeId === "minecraft:wither" || deadTypeId === "minecraft:ender_dragon" || deadTypeId === "minecraft:warden") {
        gainXp = 150;
    }

    // ----------------------------------------------------------------
    // 2. 【RPG曲線】加算前のトータルXPから、現在の「旧ハンターレベル」を正確に計算
    // ----------------------------------------------------------------
    const hunterXpObjective = server.world.scoreboard.getObjective("hunter_xp");
    const totalHunterXp = hunterXpObjective ? (hunterXpObjective.getScore(attacker) ?? 0) : 0;
    
    let oldLevel = 1;
    let tempXpForOld = totalHunterXp;
    while (true) {
        let reqXp = Math.floor((oldLevel * oldLevel * 0.5) + 10);
        if (tempXpForOld >= reqXp) {
            tempXpForOld -= reqXp; oldLevel++;
        } else {
            break;
        }
    }

    // 実際に経験値を加算
    if (hunterXpObjective) {
        hunterXpObjective.addScore(attacker, gainXp);
    }

    // 加算後の最新レベルと必要XPを再計算（レベルアップ判定）
    const newTotalXp = hunterXpObjective ? (hunterXpObjective.getScore(attacker) ?? 0) : 0;
    let currentLevel = 1;
    let tempHunterXp = newTotalXp;
    let reqHunterXpForNext = 10;
    while (true) {
        reqHunterXpForNext = Math.floor((currentLevel * currentLevel * 0.5) + 10);
        if (tempHunterXp >= reqHunterXpForNext) {
            tempHunterXp -= reqHunterXpForNext; currentLevel++;
        } else {
            break;
        }
    }

    // 【演出】ハンターレベルアップ時のファンファーレ
    if (currentLevel > oldLevel) {
        attacker.runCommand(`title @s title §l§cHUNTER LEVEL UP!`);
        attacker.runCommand(`title @s subtitle §eハンター(討伐職) Lv.${currentLevel} に到達！`);
        attacker.sendMessage(`§c[ギルド通知] §🎉討伐レベルが §eLv.${currentLevel}§a に上がりました！`);
        attacker.playSound("random.levelup", { volume: 1.0, pitch: 1.4 }); // マイナーより少し低めのワイルドな音
    } else {
        attacker.onScreenDisplay.setActionBar(`§c🏹 ハンター Lv.${currentLevel}  §f[ §e${tempHunterXp} §7/ §a${reqHunterXpForNext} XP §f] (+$${gainXp} XP)`);
    }

    // ----------------------------------------------------------------
    // 3. 【ハンター略奪】レベルに応じた確率＆個数ダブルランダム・カバン直接give
    // ----------------------------------------------------------------
    let bonusAmount = 1;
    if (oldLevel >= 1000) bonusAmount = Math.floor(Math.random() * (64 - 50 + 1)) + 50;
    else if (oldLevel >= 500) bonusAmount = Math.floor(Math.random() * (40 - 20 + 1)) + 20;
    else if (oldLevel >= 100) bonusAmount = Math.floor(Math.random() * (15 - 5 + 1)) + 5;
    else if (oldLevel >= 50)  bonusAmount = Math.floor(Math.random() * (5 - 2 + 1)) + 2;
    else if (oldLevel >= 30)  bonusAmount = Math.floor(Math.random() * (3 - 1 + 1)) + 1;
    else if (oldLevel >= 15)  bonusAmount = Math.floor(Math.random() * (2 - 1 + 1)) + 1;

    let baseChance = 0.05 + (oldLevel * 0.005);
    let randomChanceModifier = (Math.random() * 0.2) - 0.1;
    let activationChance = Math.max(0.01, Math.min(1.0, baseChance + randomChanceModifier));
    if (oldLevel >= 1000) activationChance = 1.0;

    if (Math.random() < activationChance) {
        // 倒したMob名から、増やすべき正規の戦利品アイテムIDを安全に割り出し（床は絶対に見ない）
        let targetRewardId = "minecraft:rotten_flesh"; // デフォルト（腐った肉）

        if (deadTypeId === "minecraft:skeleton") targetRewardId = "minecraft:bone";
        else if (deadTypeId === "minecraft:spider") targetRewardId = "minecraft:string";
        else if (deadTypeId === "minecraft:creeper") targetRewardId = "minecraft:gunpowder";
        else if (deadTypeId === "minecraft:slime") targetRewardId = "minecraft:slime_ball";
        else if (deadTypeId === "minecraft:witch") targetRewardId = "minecraft:glowstone_dust";
        else if (deadTypeId === "minecraft:blaze") targetRewardId = "minecraft:blaze_rod";
        else if (deadTypeId === "minecraft:ghast") targetRewardId = "minecraft:ghast_tear";
        else if (deadTypeId === "minecraft:enderman") targetRewardId = "minecraft:ender_pearl";
        else if (deadTypeId === "minecraft:wither") targetRewardId = "minecraft:wither_skeleton_skull";
        else if (deadTypeId === "minecraft:chicken") targetRewardId = "minecraft:chicken";
        else if (deadTypeId === "minecraft:cow") targetRewardId = "minecraft:beef";
        else if (deadTypeId === "minecraft:pig") targetRewardId = "minecraft:porkchop";
        else if (deadTypeId === "minecraft:sheep") targetRewardId = "minecraft:mutton";

        const playerInventory = attacker.getComponent("minecraft:inventory")?.container;
        if (playerInventory) {
            try {
                const bonusItemStack = new server.ItemStack(targetRewardId, bonusAmount);
                playerInventory.addItem(bonusItemStack);
                attacker.sendMessage(`§c【ハンター略奪】§e討伐技巧発動！カバンに直接 §c+${bonusAmount}個 §eの戦利品が追加支給されました！ (確率: ${Math.floor(activationChance * 100)}%)`);
                attacker.playSound("random.pop", { volume: 0.4, pitch: 1.1 });
            } catch (e) {
                attacker.runCommand(`give @s ${targetRewardId} ${bonusAmount}`);
            }
        }
    } else {
        const displayChance = Math.floor(activationChance * 100);
        attacker.sendMessage(`§7【略奪不発】技巧が発動しませんでした。 (今回の確率: ${displayChance}% / 次回期待値: 最大+${bonusAmount}個)`);
        attacker.playSound("note.bass", { volume: 0.1, pitch: 0.7 });
    }
});
// ====================================================================
//  🌾 【完全安全・給付方式】ファーマー（農家）固有能力システム
// ====================================================================
server.world.afterEvents.playerBreakBlock.subscribe(ev => {
    const player = ev.player;
    if (!player || !player.isValid || !player.hasTag("job_farmer")) return;

    const brokenBlock = ev.brokenBlockPermutation;
    const blockId = brokenBlock.type.id;
    const dimension = player.dimension;
    
    // 成熟した作物の収穫時のみ判定（マクロ・自動破壊施設での不正XP稼ぎを防止）
    // 統合版スクリプトの仕様に合わせ、主要な作物の成長最終フェーズを検知
    const growth = brokenBlock.getState("growth");
    const age = brokenBlock.getState("age");
    const isMature = (growth === 7 || age === 7 || blockId === "minecraft:melon_block" || blockId === "minecraft:pumpkin" || blockId === "minecraft:sugar_cane");

    if (!isMature) return;

    // 1. 【強さ連動】作物の種類によって獲得XPを変動
    let gainXp = 2; // 小麦、ニンジン、ジャガイモなど基本作物
    if (blockId === "minecraft:melon_block" || blockId === "minecraft:pumpkin") gainXp = 4;
    if (blockId === "minecraft:sweet_berry_bush") gainXp = 1;

    // 2. 【RPG曲線】現在の旧レベル計算
    const farmerXpObjective = server.world.scoreboard.getObjective("farmer_xp");
    const totalFarmerXp = farmerXpObjective ? (farmerXpObjective.getScore(player) ?? 0) : 0;
    
    let oldLevel = 1; let tempXpForOld = totalFarmerXp;
    while (true) {
        let reqXp = Math.floor((oldLevel * oldLevel * 0.5) + 10);
        if (tempXpForOld >= reqXp) { tempXpForOld -= reqXp; oldLevel++; } else { break; }
    }

    // 実際に経験値を加算
    if (farmerXpObjective) farmerXpObjective.addScore(player, gainXp);

    // 加算後の最新レベル再計算
    const newTotalXp = farmerXpObjective ? (farmerXpObjective.getScore(player) ?? 0) : 0;
    let currentLevel = 1; let tempFarmerXp = newTotalXp; let reqFarmerXpForNext = 10;
    while (true) {
        reqMinerXpForNext = Math.floor((currentLevel * currentLevel * 0.5) + 10); // 数式共通
        if (tempFarmerXp >= reqMinerXpForNext) { tempFarmerXp -= reqMinerXpForNext; currentLevel++; } else { break; }
    }

    // レベルアップ時のファンファーレ
    if (currentLevel > oldLevel) {
        player.runCommand(`title @s title §l§aFARMER LEVEL UP!`);
        player.runCommand(`title @s subtitle §eファーマー(農家) Lv.${currentLevel} に到達！`);
        player.playSound("random.levelup", { volume: 1.0, pitch: 1.8 }); // 高めのさわやかな音
    } else {
        player.onScreenDisplay.setActionBar(`§a🌾 ファーマー Lv.${currentLevel}  §f[ §e${tempFarmerXp} §7/ §a${reqMinerXpForNext} XP §f]`);
    }

    // 3. 【ファーマー略奪】レベルに応じた確率＆個数ダブルランダム・カバン直接give
    let bonusAmount = 1;
    if (oldLevel >= 1000) bonusAmount = Math.floor(Math.random() * (64 - 50 + 1)) + 50;
    else if (oldLevel >= 500) bonusAmount = Math.floor(Math.random() * (40 - 20 + 1)) + 20;
    else if (oldLevel >= 100) bonusAmount = Math.floor(Math.random() * (15 - 5 + 1)) + 5;
    else if (oldLevel >= 50)  bonusAmount = Math.floor(Math.random() * (5 - 2 + 1)) + 2;
    else if (oldLevel >= 30)  bonusAmount = Math.floor(Math.random() * (3 - 1 + 1)) + 1;
    else if (oldLevel >= 15)  bonusAmount = Math.floor(Math.random() * (2 - 1 + 1)) + 1;

    let baseChance = 0.05 + (oldLevel * 0.005);
    let randomChanceModifier = (Math.random() * 0.2) - 0.1;
    let activationChance = Math.max(0.01, Math.min(1.0, baseChance + randomChanceModifier));
    if (oldLevel >= 1000) activationChance = 1.0;

    if (Math.random() < activationChance) {
        let targetRewardId = "minecraft:wheat";
        if (blockId.includes("carrot")) targetRewardId = "minecraft:carrot";
        else if (blockId.includes("potato")) targetRewardId = "minecraft:potato";
        else if (blockId === "minecraft:melon_block") targetRewardId = "minecraft:melon_slice";
        else if (blockId === "minecraft:pumpkin") targetRewardId = "minecraft:pumpkin";
        else if (blockId === "minecraft:sugar_cane") targetRewardId = "minecraft:sugar_cane";
        else if (blockId === "minecraft:beetroot") targetRewardId = "minecraft:beetroot";

        const playerInventory = player.getComponent("minecraft:inventory")?.container;
        if (playerInventory) {
            try {
                playerInventory.addItem(new server.ItemStack(targetRewardId, bonusAmount));
                player.sendMessage(`§a【農家技巧】§e大収穫！カバンに直接 §c+${bonusAmount}個 §eの作物が追加支給されました！`);
                player.playSound("random.pop", { volume: 0.4, pitch: 1.4 });
            } catch (e) {
                player.runCommand(`give @s ${targetRewardId} ${bonusAmount}`);
            }
        }
    }
});

// ====================================================================
//  🛠️ 【クラフター専用】極秘クラフト＆一括オブジェクト管理システム
// ====================================================================

// 🌟 【運営者用設定：レシピ＆給付XPオブジェクト】
export const CRAFT_RECIPES = [
    {
        id: "haruneko:gacha_ticket",
        name: "ガチャチケット",
        description: "スタートダッシュ！ガチャを回せる特製チケット",
        giveXp: 15,
        minLevel: 1, // 👈 Lv.1から作成可能
        req: [
            { id: "minecraft:paper", amount: 10, name: "紙" },
            { id: "minecraft:gold_nugget", amount: 9, name: "金塊" }
        ],
        texname: "textures/items/gacha_ticket"
    },
    {
        id: "haruneko:stone_breaker",
        name: "ストーンブレイカー",
        description: "サバイバルの資材集めを過去にする幻の採掘ツール",
        giveXp: 2000,
        minLevel: 25, // 👈 Lv.25から作成可能
        req: [
            { id: "minecraft:cobblestone", amount: 256, name: "丸石" },
            { id: "minecraft:diamond_block", amount: 3, name: "ダイヤモンドブロック" },
            { id: "minecraft:echo_shard", amount: 5, name: "残響のかけら" }
        ],
        texname: "textures/items/stone_breaker"
    },
    {
        id: "haruneko:orestaff",
        name: "§l§4鉱§1石§b杖§r（§l§4こう§1せき§bじょう§r）",
        description: "§9大地の奥深くに眠る無数の鉱石と魔力が融合し誕生せし神秘の宝杖。",
        giveXp: 10000,
        minLevel: 50, // 👈 Lv.50から作成可能
        req: [
            { id: "minecraft:diamond_block", amount: 16, name: "ダイヤモンドブロック" },
            { id: "minecraft:redstone_block", amount: 32, name: "レッドストーンブロック" },
            { id: "minecraft:lapis_block", amount: 32, name: "ラピスラズリブロック" },
            { id: "minecraft:iron_block", amount: 16, name: "鉄ブロック" }, // 修正済み
            { id: "minecraft:stick", amount: 1, name: "棒" }
        ],
        texname: "textures/items/orestaff"
    },
    {
        id: "haruneko:messhintou",
        name: "滅震刀 (めっしんとう)",
        description: "かつて大地を断ち割ったとされる伝説の妖刀",
        giveXp: 10000,
        minLevel: 100, // 👈 Lv.100から作成可能
        req: [
            { id: "minecraft:diamond", amount: 64, name: "ダイヤモンド" },
            { id: "minecraft:iron_ingot", amount: 64, name: "鉄インゴット" },
            { id: "minecraft:gunpowder", amount: 32, name: "火薬" }
        ],
        texname: "textures/items/destructionseismic_sword"
    }
];
// 🌟 /haruneko:craft カスタムコマンドの公式起動処理
server.system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:craft",
        description: "§b限定アイテムを製造してクラフターXPを溜めます (クラフター専用) - §b構文/craft",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [],
    }, (origin, args) => {
        
        const player = origin.sourceEntity; 
        if (!player) return;

        server.system.runTimeout(() => {
            if (!player.isValid) return;

            // クラフタータグがない場合は拒否
            if (!player.hasTag("job_crafter")) {
                player.sendMessage("§c[ギルド通知] このコマンドはクラフター（匠職人）しか実行できません！");
                player.playSound("note.bass");
                return;
            }

            // 現在のトータルXPからレベルを正確に逆算
            const crafterXpObjective = server.world.scoreboard.getObjective("crafter_xp");
            const totalCrafterXp = crafterXpObjective ? (crafterXpObjective.getScore(player) ?? 0) : 0;
            let oldLevel = 1; 
            let tempCrafterXp = totalCrafterXp; 
            let reqXp = 10;
            
            while (true) {
                reqXp = Math.floor((oldLevel * oldLevel * 0.5) + 10);
                if (tempCrafterXp >= reqXp) { 
                    tempCrafterXp -= reqXp; 
                    oldLevel++; 
                } else { 
                    break; 
                }
            }

            // UIボタンを動的生成
            const form = new ActionFormData()
                .title("§b匠の極秘クラフトメニュー")
                .body(`現在のクラフターLv: §eLv.${oldLevel}§r\n製造したいカスタムアイテムを選択してください。\n完成時に【専用の職人XP】が手元に直接給付されます！`);

            for (const recipe of CRAFT_RECIPES) {
                let reqText = recipe.req.map(r => `${r.name}x${r.amount}`).join(" / ");
                let levelReqStr = recipe.minLevel ? ` §7[要Lv.${recipe.minLevel}]` : "";
                form.button(`§0[製造] §l${recipe.name}§r${levelReqStr}\n§2【素材】${reqText} §d[+${recipe.giveXp} XP]`, `${recipe.texname}`);
            }

            form.show(player).then((response) => {
                if (response.canceled) return;

                const selectedRecipe = CRAFT_RECIPES[response.selection];
                if (!selectedRecipe) return;

                // 1. レベル制限のチェック
                if (selectedRecipe.minLevel && oldLevel < selectedRecipe.minLevel) {
                    player.sendMessage(`§c[クラフト失敗] ${selectedRecipe.name} の製造には §eLv.${selectedRecipe.minLevel} §c以上が必要です！（現在: Lv.${oldLevel} / ああと ${selectedRecipe.minLevel - oldLevel} レベル必要）`);
                    player.playSound("note.bass");
                    return;
                }

                // 2. 素材のチェックと不足分の詳細算出
                const missingItems = getMissingItems(player, selectedRecipe.req);
                if (missingItems.length > 0) {
                    let missingText = missingItems.map(m => `${m.name} あと ${m.amount}個`).join("、");
                    player.sendMessage(`§c[クラフト失敗] ${selectedRecipe.name} の素材が不足しています！\n§7不足している素材: §e${missingText}`);
                    player.playSound("note.bass");
                    return;
                }

                // 3. 素材を一括消費してクラフト実行
                if (consumeItems(player, selectedRecipe.req)) {
                    
                    // カバンへ完成品を給付
                    const container = player.getComponent("minecraft:inventory")?.container;
                    if (container) {
                        container.addItem(new server.ItemStack(selectedRecipe.id, 1));
                    } else {
                        player.runCommand(`give @s ${selectedRecipe.id} 1`);
                    }

                    // XP加算
                    if (crafterXpObjective) {
                        crafterXpObjective.addScore(player, selectedRecipe.giveXp);
                    }

                    // 最新レベル計算と演出
                    const newTotalXp = crafterXpObjective ? (crafterXpObjective.getScore(player) ?? 0) : 0;
                    let currentLevel = 1; 
                    let tempNewXp = newTotalXp; 
                    let reqNewXp = 10;
                    
                    while (true) {
                        reqNewXp = Math.floor((currentLevel * currentLevel * 0.5) + 10);
                        if (tempNewXp >= reqNewXp) { 
                            tempNewXp -= reqNewXp; 
                            currentLevel++; 
                        } else { 
                            break; 
                        }
                    }

                    if (currentLevel > oldLevel) {
                        player.runCommand(`title @s title §l§bCRAFTER LEVEL UP!`);
                        player.runCommand(`title @s subtitle §eクラフター(匠職人) Lv.${currentLevel} に到達！`);
                        player.sendMessage(`§6[ギルド通知] §a職人レベルが §eLv.${currentLevel}§a に上がりました！製造効率がさらに覚醒します！`);
                        player.playSound("random.levelup", { volume: 1.0, pitch: 1.2 });
                    } else {
                        player.sendMessage(`§b【製造成功】§e${selectedRecipe.name}§a の錬成に成功しました！ §d(+${selectedRecipe.giveXp} 職人XP獲得)`);
                        player.playSound("random.pop", { volume: 0.5, pitch: 1.4 });
                        player.onScreenDisplay.setActionBar(`§bクラフター Lv.${currentLevel}  §f[ §e${tempNewXp} §7/ §a${reqNewXp} XP §f]`);
                    }

                } else {
                    player.sendMessage(`§c[クラフト失敗] 素材の消費処理に失敗しました。`);
                    player.playSound("note.bass");
                }
            });
        }, 1);
    });
});

/**
 * プレイヤーのインベントリから指定された素材が何個足りないかリストアップする関数
 */
function getMissingItems(player, requirements) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return requirements;

    let missing = [];

    for (const req of requirements) {
        let playerHasCount = 0;
        // インベントリ走査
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
 * 素材が足りている場合に実際にインベントリから消費する関数
 */
function consumeItems(player, requirements) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return false;

    // 二重チェック（念のため）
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

    // 消費処理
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



// PT（プレイヤーテレポート）の申請状態を一時保存するマップ (キー: 申請された人の名前, 値: 申請した人の名前)
const ptRequests = new Map();

server.system.beforeEvents.startup.subscribe(ev => {
    
    // ==========================================
    // PT統合コマンド (/haruneko:pt <アクション> <相手のゲーマータグ>)
    // ==========================================
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:pt",
        description: "プレイヤーテレポート(PT)の申請・承認・拒否などを行います - §b構文/pt <アクション> <ゲーマータグ>§rアクション一覧 ask 申請を送る accept 承認 deny 拒否",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [
            { 
                name: "action", 
                description: "行いたい操作 (ask: 申請を送る / accept: 承認する / deny: 拒否する)",
                type: server.CustomCommandParamType.String 
            },
            { 
                name: "gamertag", 
                description: "対象となるプレイヤーのゲーマータグ",
                type: server.CustomCommandParamType.String 
            }
        ],
        optionalParameters: [],
    }, (origin, args) => {
        const player = origin.sourceEntity;
        if (!player) return;

        // 引数の取得（args[0]がaction、args[1]がgamertagになります）
        const action = args[0].trim().toLowerCase();
        const targetInput = args[1].trim();

        server.system.runTimeout(() => {
            if (!player.isValid) return;

            // ------------------------------------------
            // 【アクション：ask】 ＝ テレポート申請を送る
            // ------------------------------------------
            if (action === "ask" || action === "send" || action === "to") {
                // 全プレイヤーの中から、入力された名前に一致する人を検索 (大文字小文字を区別しない)
                const allPlayers = server.world.getAllPlayers();
                const targetPlayer = allPlayers.find(p => p.name.toLowerCase().includes(targetInput.toLowerCase()));

                if (!targetPlayer) {
                    player.sendMessage(`§c[PTエラー] "${targetInput}" というプレイヤーは見つかりませんでした。`);
                    player.playSound("note.bass");
                    return;
                }

                if (targetPlayer.name === player.name) {
                    player.sendMessage("§c[PTエラー] 自分自身にPT申請は送れません。");
                    player.playSound("note.bass");
                    return;
                }

                // 申請データを登録 (相手の名前をキーにして、自分の名前を保存)
                ptRequests.set(targetPlayer.name, player.name);

                player.sendMessage(`§a[PT] §e${targetPlayer.name}§f にプレイヤーテレポート申請を送信しました。`);
                player.playSound("random.pop", { volume: 0.5, pitch: 1.2 });

                targetPlayer.sendMessage(`§a[PT] §e${player.name}§f からプレイヤーテレポート申請が届いています。`);
                targetPlayer.sendMessage(`§a[PT] 許可する場合は §b/haruneko:pt accept ${player.name} §fを実行してください。`);
                targetPlayer.playSound("random.click", { volume: 1.0, pitch: 1.0 });

                // 60秒後に自動的に申請をタイムアウトさせる
                server.system.runTimeout(() => {
                    if (ptRequests.get(targetPlayer.name) === player.name) {
                        ptRequests.delete(targetPlayer.name);
                        if (player.isValid) player.sendMessage(`§c[PT] ${targetPlayer.name} への申請がタイムアウトしました。`);
                        if (targetPlayer.isValid) targetPlayer.sendMessage(`§c[PT] ${player.name} からの申請がタイムアウトしました。`);
                    }
                }, 1200); // 1200 ticks = 60秒
                return;
            }

            // ------------------------------------------
            // 【アクション：accept】 ＝ 届いている申請を承認
            // ------------------------------------------
            if (action === "accept" || action === "yes") {
                // 自分宛ての申請があるか確認
                const requesterName = ptRequests.get(player.name);

                // そもそも申請が来ていない、または指定した相手からの申請ではない場合
                // ※大文字小文字の違いや部分一致を許容してチェックします
                if (!requesterName || !requesterName.toLowerCase().includes(targetInput.toLowerCase())) {
                    player.sendMessage(`§c[PTエラー] ${targetInput} からのプレイヤーテレポート申請は届いていません。`);
                    player.playSound("note.bass");
                    return;
                }

                const allPlayers = server.world.getAllPlayers();
                const requesterPlayer = allPlayers.find(p => p.name === requesterName);

                if (!requesterPlayer || !requesterPlayer.isValid) {
                    player.sendMessage("§c[PTエラー] 申請元のプレイヤーがオフライン、または存在しません。");
                    ptRequests.delete(player.name);
                    player.playSound("note.bass");
                    return;
                }

                // テレポート処理
                requesterPlayer.teleport(player.location, {
                    dimension: player.dimension
                });

                player.sendMessage(`§b[PT] §e${requesterPlayer.name}§a のPT申請を承認しました！`);
                player.playSound("random.levelup", { volume: 0.5, pitch: 1.5 });

                requesterPlayer.sendMessage(`§b[PT] §e${player.name}§a にPT申請が承認されました！`);
                requesterPlayer.playSound("random.levelup", { volume: 0.5, pitch: 1.5 });

                ptRequests.delete(player.name);
                return;
            }

            // ------------------------------------------
            // 【アクション：deny】 ＝ 届いている申請を拒否する（拡張パーツ）
            // ------------------------------------------
            if (action === "deny" || action === "no") {
                const requesterName = ptRequests.get(player.name);

                if (!requesterName || !requesterName.toLowerCase().includes(targetInput.toLowerCase())) {
                    player.sendMessage(`§c[PTエラー] ${targetInput} からの申請データが見つかりません。`);
                    player.playSound("note.bass");
                    return;
                }

                const allPlayers = server.world.getAllPlayers();
                const requesterPlayer = allPlayers.find(p => p.name === requesterName);

                if (requesterPlayer && requesterPlayer.isValid) {
                    requesterPlayer.sendMessage(`§c[PT] ${player.name} にテレポート申請が拒否されました。`);
                    requesterPlayer.playSound("note.bass");
                }

                player.sendMessage(`§e[PT] ${requesterName} からのPT申請を拒否しました。`);
                player.playSound("random.click", { volume: 0.5, pitch: 0.8 });
                
                ptRequests.delete(player.name);
                return;
            }

            // ------------------------------------------
            // 該当するアクションがなかった場合
            // ------------------------------------------
            player.sendMessage("§c[PTエラー] 無効な引数です。ask, accept, deny のいずれかを指定してください。");
            player.playSound("note.bass");

        }, 1);
    });
});









function getPlayerItemCount(player, itemId) {
    try {
        const container = player.getComponent("inventory")?.container;
        if (!container) return 0;
        let count = 0;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === itemId) {
                count += item.amount;
            }
        }
        return count;
    } catch (e) {
        return 0;
    }
}

function removePlayerItems(player, itemId, amount) {
    try {
        const container = player.getComponent("inventory")?.container;
        if (!container) return false;
        let remaining = amount;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === itemId) {
                if (item.amount <= remaining) {
                    remaining -= item.amount;
                    container.setItem(i, undefined);
                } else {
                    item.amount -= remaining;
                    container.setItem(i, item);
                    remaining = 0;
                }
                if (remaining <= 0) break;
            }
        }
        return remaining === 0;
    } catch (e) {
        return false;
    }
}

// --- Dynamic Properties でショップデータを管理 ---
function loadShops() {
    try {
        const data = world.getDynamicProperty("haruneko:custom_shops");
        if (data) return JSON.parse(data);
    } catch (e) {}
    return [];
}

function saveShops(shops) {
    try {
        world.setDynamicProperty("haruneko:custom_shops", JSON.stringify(shops));
    } catch (e) {}
}

// プレイヤーごとに最後に置いたブロックを一時保存
const lastPlacedBlocks = new Map();

// --- カスタムコマンド登録 (/shop) ---
system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:shop",
        description: "自分のショップの在庫やお金管理ができます - §b構文/shop",
        permissionLevel: 0,
        mandatoryParameters: [],
        optionalParameters: [],
    }, (origin, args) => {
        const player = origin.sourceEntity;
        if (!player) return;

        system.runTimeout(() => {
            openShopManageList(player); // /shop では在庫管理メニューを開く
        }, 1);
    });
});

// --- ① shopブロックを置いたとき（選択・紐付け専用） ---
world.afterEvents.playerPlaceBlock.subscribe((event) => {
    const block = event.block;
    const player = event.player;

    if (block.typeId === "haruneko:shop") {
        lastPlacedBlocks.set(player.id, block);
        openShopSelectList(player); // 置いたときは「どのショップを紐付けるか」を選ぶ
    }
});

// --- ② ブロックを壊したとき：真上のテキストだけをピンポイントで消去 ---
world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    
    if (block.typeId === "haruneko:shop") {
        const dim = block.dimension;
        const loc = {
            x: block.location.x,
            y: block.location.y,
            z: block.location.z
        };
        
        system.run(() => {
            const aboveLoc = { 
                x: loc.x + 0.5, 
                y: loc.y + 1.0, 
                z: loc.z + 0.5 
            };
            
            const entities = dim.getEntities({
                location: aboveLoc,
                maxDistance: 0.4
            });
            
            for (const entity of entities) {
                const tags = entity.getTags();
                const hasShopTag = tags.some(tag => tag.endsWith("_shop") || tag.includes("_shop"));
                
                if (entity.typeId === "haruneko:text" && hasShopTag) {
                    try {
                        entity.remove();
                    } catch (e) {}
                }
            }

            let customShops = loadShops();
            const filteredShops = customShops.filter(s => 
                !(s.x === loc.x && s.y === loc.y && s.z === loc.z)
            );
            saveShops(filteredShops);
        });
    }
});

system.beforeEvents.startup.subscribe((initEvent) => {
    initEvent.blockComponentRegistry.registerCustomComponent("haruneko:shop_interact", {
        onPlayerInteract(event) {
            const player = event.player;
            const block = event.block;
            if (!player || !block) return;

            const customShops = loadShops();
            const targetShop = customShops.find(s => s.x === block.location.x && s.y === block.location.y && s.z === block.location.z);

            if (targetShop) {
                openShopTradeModal(player, targetShop);
            } else {
                player.sendMessage(`§cこのショップブロックにはデータが紐付いていません。`);
            }
        }
    });
});

// --- ④ ブロック設置時の選択・紐付けメニュー ---
function openShopSelectList(player) {
    const form = new ActionFormData();
    form.title("ショップの紐付け選択");
    
    form.button(`§a§l＋ 新しいショップを作る\n§2[費用: 1000円]`);

    const customShops = loadShops();
    // 💡 自分自身がオーナーのショップだけを抽出する
    const myShops = customShops.filter(shop => shop.owner === player.name);

    myShops.forEach((shop) => {
        const typeText = shop.isSelling ? "§6[販売]" : "§b[買取]";
        form.button(`${typeText} §l${shop.name}\n§2[価格: ${shop.price}円 / 在庫: ${shop.stock}]`);
    });

    form.show(player).then((response) => {
        if (response.canceled) return;
        
        const selection = response.selection;
        const block = lastPlacedBlocks.get(player.id);

        if (selection === 0) {
            openCreateShopModal(player, block);
        } else {
            const shopIndex = selection - 1;
            const selectedShop = myShops[shopIndex]; // 絞り込んだ配列から取得
            
            if (selectedShop && block) {
                const allShops = loadShops();
                const targetInAll = allShops.find(s => s.name === selectedShop.name && s.owner === player.name);
                
                if (targetInAll) {
                    targetInAll.x = block.location.x;
                    targetInAll.y = block.location.y;
                    targetInAll.z = block.location.z;
                    saveShops(allShops);

                    spawnShopEntity(player, targetInAll, block);
                    player.sendMessage(`§aショップ「${targetInAll.name}」をこのブロックに紐付けました！`);
                }
            } else {
                player.sendMessage(`§cブロックの位置情報が見つかりませんでした。`);
            }
        }
    }).catch(err => player.sendMessage(`エラー: ${err.message}`));
}

// --- ⑤ /shop コマンド時のショップ個別在庫管理メニュー ---
function openShopManageList(player) {
    const form = new ActionFormData();
    form.title("ショップ在庫・売上管理");

    const customShops = loadShops();
    // 💡 自分（player.name）がオーナーのショップだけをフィルターする
    const myShops = customShops.filter(shop => shop.owner === player.name);

    if (myShops.length === 0) {
        player.sendMessage(`§cあなたが管理できるショップはまだありません。`);
        return;
    }

    myShops.forEach((shop) => {
        const typeText = shop.isSelling ? "§6[販売]" : "§b[買取]";
        form.button(`${typeText} §l${shop.name}\n§2[在庫: ${shop.stock} / 資金: ${shop.balance}円]`);
    });

    form.show(player).then((response) => {
        if (response.canceled) return;
        const selectedShop = myShops[response.selection]; // 絞り込んだリストから選択
        if (selectedShop) {
            openShopDetailManageModal(player, selectedShop);
        }
    }).catch(err => player.sendMessage(`エラー: ${err.message}`));
}

// --- ⑥ 個別ショップの在庫・資金管理モーダル（所持数・所持金表示対応版） ---
function openShopDetailManageModal(player, shopData) {
    const modal = new ModalFormData();
    modal.title(`管理: ${shopData.name}`);
    
    // 💡 プレイヤーの現在の所持金と、対象アイテムの手持ち数を取得して表示する
    const playerMoney = getMoney(player);
    const playerItemCount = getPlayerItemCount(player, shopData.itemId);

    // 0番目: 在庫の追加・削減（手持ちの数も表示）
    modal.textField(
        `§e[あなた情報] 所持金: ${playerMoney}円 | 手持ちの「${shopData.itemId}」: ${playerItemCount}個\n§r§f現在のショップ在庫: ${shopData.stock}個 (価格: ${shopData.price}円)\n§r在庫の追加 (+数) / 削減 (-数)`, 
        `例: 10 または -5`
    );

    // 1番目: 資金の追加・引き出し
    modal.textField(
        `§e現在のショップ資金: ${shopData.balance}円\n§r資金の追加 (+) / 引き出し (-)`, 
        `例: 1000 または -1000`
    );

    modal.show(player).then((result) => {
        if (result.canceled) return;

        const values = result.formValues;
        if (!values || values.length === 0) {
            player.sendMessage(`§cエラー: 入力値が取得できませんでした。`);
            return;
        }

        const stockInput = values[0] !== undefined ? String(values[0]).trim() : "";
        const balanceInput = values[1] !== undefined ? String(values[1]).trim() : "";

        const addStock = stockInput !== "" ? parseInt(stockInput) || 0 : 0;
        const balanceChange = balanceInput !== "" ? parseInt(balanceInput) || 0 : 0;

        // 💡 在庫を増やす（プラス）とき、自分がその個数以上持っているかチェックする場合
        if (addStock > 0) {
            const currentItemCount = getPlayerItemCount(player, shopData.itemId);
            if (currentItemCount < addStock) {
                player.sendMessage(`§c手持ちのアイテムが足りないため、${addStock}個も追加できません！（あなたの手持ち: ${currentItemCount}個）`);
                return;
            }
            // 実際にプレイヤーのインベントリからアイテムを減らしてショップの在庫にする
            if (!removePlayerItems(player, shopData.itemId, addStock)) {
                player.sendMessage(`§cアイテムの回収に失敗しました。`);
                return;
            }
        }

        const customShops = loadShops();
        const targetShop = customShops.find(s => s.name === shopData.name);
        if (!targetShop) return;

        let msg = `§aショップ「${targetShop.name}」のデータを更新しました！`;

        // 1. 在庫の更新処理
        if (addStock !== 0) {
            targetShop.stock = Math.max(0, (Number(targetShop.stock) || 0) + addStock);
            if (addStock > 0) {
                msg += `\n在庫: +${addStock}個 (手持ちから消費しました)`;
            } else {
                msg += `\n在庫: ${addStock}個 (※在庫を減らしてもアイテムは手持ちに戻りません)`;
            }
        } else {
            msg += `\n在庫: 変動なし`;
        }

        // 2. 資金の更新・引き出し処理
        if (balanceChange !== 0) {
            const currentBalance = Number(targetShop.balance) || 0;

            if (balanceChange < 0) {
                const drawAmount = Math.abs(balanceChange);
                if (currentBalance < drawAmount) {
                    player.sendMessage(`§cショップの資金が足りないため、${drawAmount}円は引き出せません！（現在のショップ資金: ${currentBalance}円）`);
                    return;
                }
                targetShop.balance = currentBalance - drawAmount;
                addMoney(player, drawAmount);
                msg += `\n資金引き出し: ${drawAmount}円を手持ちに追加しました`;
            } else {
                targetShop.balance = currentBalance + balanceChange;
                msg += `\n資金追加: +${balanceChange}円`;
            }
        } else {
            msg += `\n資金: 変動なし`;
        }

        saveShops(customShops);
        player.sendMessage(msg);
    }).catch(err => player.sendMessage(`エラー: ${err.message}`));
}

// --- ⑦ 新しいショップを作成するフォーム ---
function openCreateShopModal(player, block) {
    const playerMoney = getMoney(player);
    if (playerMoney < 1000) {
        player.sendMessage(`§c所持金が1000円未満のため、ショップを作成できません。`);
        return;
    }

    const modal = new ModalFormData();
    modal.title(`新しいショップの作成 (費用: 1000円)`);
    
    modal.textField("ショップ名（ボタンのタイトル）", "例：ダイヤ屋さん");
    modal.dropdown("ショップの種類", ["販売 (プレイヤーに売る)", "買取 (プレイヤーから買い取る)"]);
    modal.textField("アイテムID", "例：minecraft:diamond");
    modal.textField("価格 (1個あたりの金額)", "例：100");

    modal.show(player).then((result) => {
        if (result.canceled) return;

        const [shopName, shopTypeIndex, itemId, priceStr] = result.formValues;

        if (!shopName || !itemId || !priceStr) {
            player.sendMessage(`§c未入力の項目があるため、作成をキャンセルしました。`);
            return;
        }

        const price = parseInt(priceStr);
        if (isNaN(price) || price <= 0) {
            player.sendMessage(`§c価格には有効な数値を入力してください。`);
            return;
        }

        addMoney(player, -1000);

        const customShops = loadShops();
        const newShop = {
            name: shopName,
            owner: player.name, // 💡 ここで作成者の名前をオーナーとして保存！
            isSelling: shopTypeIndex === 0,
            itemId: itemId.trim(),
            price: price,
            stock: 0,   
            balance: 0,
            x: block ? block.location.x : 0,
            y: block ? block.location.y : 0,
            z: block ? block.location.z : 0
        };
        customShops.push(newShop);
        saveShops(customShops);

        if (block) {
            spawnShopEntity(player, newShop, block);
        }

        player.sendMessage(`§a1000円を支払って新しいショップ「${shopName}」を作成しました！`);
    }).catch(err => player.sendMessage(`エラー: ${err.message}`));
}

// --- ⑧ ブロックの上に text を召喚 ＆ タグ付与 ---
function spawnShopEntity(player, shopData, block) {
    if (!block) return;

    const dim = block.dimension;
    const loc = {
        x: block.location.x + 0.5,
        y: block.location.y + 1.0,
        z: block.location.z + 0.5
    };
    
    const typeText = shopData.isSelling ? "販売" : "買取";
    const entityName = `${shopData.name} §8[${typeText}] §f品: ${shopData.itemId} §e価格: ${shopData.price}円`;

    try {
        const entity = dim.spawnEntity("haruneko:text", loc);
        entity.nameTag = entityName;

        const playerName = player.name.replace(/\s+/g, "_");
        const shopNameTag = shopData.name.replace(/\s+/g, "_");
        const customTag = `${playerName}_${shopNameTag}_shop`;
        
        entity.addTag(customTag);
    } catch (e) {
        console.warn("エンティティの召喚に失敗しました: " + e);
    }
}

// --- ⑨ 右クリック時の売買メニュー ---
function openShopTradeModal(player, shopData) {
    const modal = new ModalFormData();
    modal.title(`${shopData.name || "ショップ"}`);

    const stock = Number(shopData.stock) || 0;
    const balance = Number(shopData.balance) || 0;
    const price = Number(shopData.price) || 0;
    
    let maxLimit = 0;
    if (shopData.isSelling) {
        const playerMoney = getMoney(player);
        const affordableCount = (price > 0) ? Math.floor(playerMoney / price) : stock;
        maxLimit = Math.min(stock, affordableCount);
        
        modal.label(`§e【販売ショップ】\nアイテム: ${shopData.itemId || "不明"}\n価格: ${price}円\n現在の在庫: ${stock}個\n所持金で買える最大数: ${Math.max(0, affordableCount)}個`);
    } else {
        const playerHas = getPlayerItemCount(player, shopData.itemId);
        const shopCanBuy = (price > 0) ? Math.floor(balance / price) : playerHas;
        maxLimit = Math.min(playerHas, shopCanBuy);

        modal.label(`§e【買取ショップ】\nアイテム: ${shopData.itemId || "不明"}\n価格: ${price}円\nショップ所持金: ${balance}円\n手持ちの数: ${playerHas}個`);
    }

    if (isNaN(maxLimit) || maxLimit <= 0) {
        player.sendMessage(shopData.isSelling ? `§c在庫切れ、または所持金が足りません！` : `§c対象アイテムを持っていないか、ショップの所持金が足りません！`);
        return;
    }

    modal.slider("いくつ取引しますか？", 1, maxLimit);

    modal.show(player).then((result) => {
        if (result.canceled) return;

        if (!result.formValues || result.formValues.length === 0) return;

        let amount = undefined;
        for (const val of result.formValues) {
            if (typeof val === "number") {
                amount = val;
                break;
            }
        }

        if (amount === undefined) {
            amount = result.formValues[result.formValues.length - 1];
        }

        if (amount === undefined || isNaN(amount) || amount <= 0) return;

        const customShops = loadShops();
        const targetShop = customShops.find(s => s.name === shopData.name);
        if (!targetShop) return;

        targetShop.stock = Number(targetShop.stock) || 0;
        targetShop.balance = Number(targetShop.balance) || 0;
        targetShop.price = Number(targetShop.price) || 0;

        if (targetShop.isSelling) {
            const totalPrice = targetShop.price * amount;
            if (getMoney(player) < totalPrice) {
                player.sendMessage(`§c所持金が足りません！`);
                return;
            }
            if (targetShop.stock < amount) {
                player.sendMessage(`§cショップの在庫が足りません！`);
                return;
            }

            addMoney(player, -totalPrice);
            targetShop.balance += totalPrice;
            targetShop.stock -= amount;
            player.runCommand(`give @s ${targetShop.itemId} ${amount}`);
            
            player.sendMessage(`§a${targetShop.itemId} を ${amount} 個購入しました！（合計: ${totalPrice}円）`);
        } else {
            const totalPrice = targetShop.price * amount;
            if (targetShop.balance < totalPrice) {
                player.sendMessage(`§cショップの所持金が足りません！`);
                return;
            }
            if (!removePlayerItems(player, targetShop.itemId, amount)) {
                player.sendMessage(`§c手持ちのアイテムが足りません！`);
                return;
            }

            addMoney(player, totalPrice);
            targetShop.balance -= totalPrice;
            targetShop.stock += amount;

            player.sendMessage(`§a${targetShop.itemId} を ${amount} 個売却しました！（獲得: ${totalPrice}円）`);
        }

        saveShops(customShops);
    }).catch(err => player.sendMessage(`エラー: ${err.message}`));
}

world.afterEvents.itemUse.subscribe(evd => {
	if (evd.itemStack.typeId !== `haruneko:debugstick`) return;
	primaryMenu(evd.source);
});
function primaryMenu(player) {
	new ChestFormData('large')
		.title('§l§5Primary Menu')
		.button(21, '§l§6Test Item 1', ['', '§r§7A testing item'], 'minecraft:magma_cream', 14)
		.button(22, '§l§nTest Item 2', ['', '§r§7Another item'], 'textures/items/netherite_axe', 1, 10)
		.button(23, '§l§bTest Item 3', ['', '§r§7A third item'], 'minecraft:tnt', 64, 0, true)
		.button(30, '§l§2Test Item 4', ['', '§r§7A fourth item'], 'custom:item', 64, 0, true)
		.button(45, '§l§6OPEN FURNACE MENU!', ['', '§r§7Check out the furnace UI!'], 'minecraft:furnace', 1, 0, true)
		.pattern([
			'_________',
			'__xxxxx__',
			'__x___x__',
			'__x___x__',
			'__xxxxx__',
		], {
			x: { itemName: { rawtext: [{ text: "Pattern" }] }, itemDesc: ['§7This is a pattern!'], enchanted: false, stackAmount: 1, texture: 'minecraft:black_stained_glass_pane' },
		})
		.show(player).then(response => {
			if (response.canceled) return;
			world.sendMessage(`${player.name} has chosen item ${response.selection}`);
			if (response.selection === 45) return furnaceMenu(player);
		})
};
function furnaceMenu(player) {
	new FurnaceFormData(false) // true if furnace is lit or false if not
		.title('§l§6Furnace Menu')

		// 0 is input item, 1 is fuel and 2 is output item.
		.button(0, 'Cod', ['', '§7This is a fish'], 'minecraft:cod')
		.button(1, 'Coal', ['', '§7This is fuel'], 'minecraft:coal')
		.button(2, 'Stick', ['', '§7...which makes a stick!?'], 'textures/items/stick', 64)
		.show(player).then(response => {
			if (response.canceled) return;
			world.sendMessage(`${player.name} has chosen item ${response.selection}`);
			return primaryMenu(player);
		})
};








const SUITS = ['♠', '♣', '♥', '♦'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUES = { '2':2, '3':3, '4':4, '5':5, '6':6, '7':7, '8':8, '9':9, '10':10, 'J':11, 'Q':12, 'K':13, 'A':14 };

const DEFAULT_COST = 10;
const MIN_COST = 10;
const CURRENCY_UNIT = "G";

const pokerSessions = new Map();

function getSuitColor(suit) {
    if (suit === '♥') return '§c';
    if (suit === '♦') return '§6';
    if (suit === '♠') return '§7';
    if (suit === '♣') return '§a';
    return '§f';
}

function createShuffledDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            const color = getSuitColor(suit);
            deck.push({
                suit,
                rank,
                value: RANK_VALUES[rank],
                name: `${color}${suit} ${rank}`
            });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

// DQ11風の役判定と倍率
function evaluatePokerHand(cards) {
    const ranks = cards.map(c => c.value).sort((a, b) => a - b);
    const suits = cards.map(c => c.suit);
    const isFlush = suits.every(s => s === suits[0]);
    
    let isStraight = false;
    if (ranks[4] - ranks[0] === 4 && new Set(ranks).size === 5) isStraight = true;
    if (ranks.toString() === '2,3,4,5,14') isStraight = true;
    
    const counts = {};
    for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
    const countValues = Object.values(counts).sort((a, b) => b - a);
    
    if (isFlush && isStraight) {
        if (ranks[0] === 10) return { name: '§6ロイヤルフラッシュ！', multiplier: 500 };
        return { name: '§eストレートフラッシュ！', multiplier: 100 };
    }
    if (countValues[0] === 4) return { name: '§cフォーカード！', multiplier: 50 };
    if (countValues[0] === 3 && countValues[1] === 2) return { name: '§bフルハウス！', multiplier: 20 };
    if (isFlush) return { name: '§aフラッシュ！', multiplier: 10 };
    if (isStraight) return { name: '§dストレート！', multiplier: 5 };
    if (countValues[0] === 3) return { name: '§9スリーカード！', multiplier: 3 };
    if (countValues[0] === 2 && countValues[1] === 2) return { name: '§3ツーペア！', multiplier: 2 };
    
    return { name: '§8役なし（ハズレ）', multiplier: 0 };
}

function setupDoubleUp(session) {
    const duDeck = createShuffledDeck();
    session.duDealerCard = duDeck.pop();
    session.duChoices = [duDeck.pop(), duDeck.pop(), duDeck.pop(), duDeck.pop()];
    session.duPickedIndex = -1;
    session.duStatus = 'playing';
    session.phase = 'doubleup';
}

/**
 * ポーカーのメインメニューを開く関数
 */
export function pokermainmenu(player, cost = DEFAULT_COST) {
    const validCost = (typeof cost === "number" && cost >= MIN_COST) ? cost : MIN_COST;
    let session = pokerSessions.get(player.name);
    
    // 新規ゲーム開始時
    if (!session) {
        const currentMoney = getMoney(player);
        if (currentMoney < validCost) {
            player.playSound("note.bass", { pitch: 0.7 });
            player.sendMessage(`§c[ポーカー] お金が足りません！（必要: ${validCost}${CURRENCY_UNIT} / 所持: ${currentMoney}${CURRENCY_UNIT}）`);
            return;
        }
        
        addMoney(player, -validCost);
        player.playSound("random.orb", { pitch: 1.2 });
        player.sendMessage(`§e[ポーカー] ${validCost}${CURRENCY_UNIT} 支払ってゲームを開始！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);
        
        const deck = createShuffledDeck();
        const initialCards = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];

        session = {
            cost: validCost,
            deck: deck,
            cards: initialCards,
            holds: [false, false, false, false, false],
            phase: 'select',
            lastResult: '',
            currentReward: 0,
            duDealerCard: null,
            duChoices: [],
            duPickedIndex: -1,
            duStatus: ''
        };
        pokerSessions.set(player.name, session);
    }

    const currentCost = session.cost;
    const form = new ChestFormData('small');

    // ==========================================
    // 【ダブルアップ画面】
    // ==========================================
    if (session.phase === 'doubleup') {
        form.title(`§lダブルアップ！ (現在: ${session.currentReward}${CURRENCY_UNIT})`);
        form.pattern([
            'xxxxxxxxx',
            'x_x____xx',
            'xxxxxxxxx',
        ], {
            x: { itemName: { rawtext: [{ text: "" }] }, texture: 'minecraft:black_stained_glass_pane' }
        });

        form.button(
            10,
            `§l§e【親】 ${session.duDealerCard.name}`,
            ['§r§7このカードより強い数字を選べ！', '§r§8(弱) 2 ＜ ... ＜ K ＜ A (強)'],
            'minecraft:filled_map',
            1
        );

        const choiceSlots = [12, 13, 14, 15];
        for (let i = 0; i < 4; i++) {
            const card = session.duChoices[i];
            if (session.duStatus === 'playing') {
                form.button(
                    choiceSlots[i],
                    `§l§b[ ? ] カード ${i + 1}`,
                    ['§r§7クリックしてこのカードをめくる！'],
                    'minecraft:book',
                    1
                );
            } else {
                const isPicked = (i === session.duPickedIndex);
                const titlePrefix = isPicked ? '§l§a【選択】 ' : '§r§8';
                const lore = isPicked ? ['§r§eあなたが選んだカード'] : ['§r§7他のカード'];
                const icon = isPicked ? 'minecraft:writable_book' : 'minecraft:paper';
                form.button(choiceSlots[i], `${titlePrefix}${card.name}`, lore, icon, 1);
            }
        }

        if (session.duStatus === 'playing') {
            form.button(
                17,
                '§l§2やめて受け取る（終了）',
                [`§r§e${session.currentReward}${CURRENCY_UNIT} を受け取って終了`],
                'minecraft:gold_nugget',
                1
            );
        } else if (session.duStatus === 'win') {
            form.button(
                17,
                '§l§6さらにダブルアップ！',
                [
                    `§r§a勝利！ 現在 ${session.currentReward}${CURRENCY_UNIT}`,
                    '§r§7クリックで次の勝負へ進みます'
                ],
                'minecraft:gold_ingot',
                1
            );
            form.button(
                10,
                '§l§2ここでやめて受け取る（終了）',
                [`§r§e${session.currentReward}${CURRENCY_UNIT} を受け取って終了`],
                'minecraft:emerald',
                1
            );
        } else if (session.duStatus === 'draw') {
            form.button(
                17,
                '§l§e引き分け！もう一度',
                ['§r§7同じ強さでした。クリックで再挑戦！'],
                'minecraft:clock',
                1
            );
        } else if (session.duStatus === 'lose') {
            form.button(
                17,
                '§l§c敗北... 終了する',
                ['§r§7配当は没収されました...', '§r§7クリックでゲームを終了します'],
                'minecraft:barrier',
                1
            );
        }

        form.show(player).then(response => {
            if (response.canceled) {
                // 敗北確定後に閉じた場合は完全終了
                if (session.duStatus === 'lose') {
                    pokerSessions.delete(player.name);
                    return;
                }
                // カード選択中・勝利選択中・引き分け中に閉じた場合は中断保存
                player.sendMessage("§e[ポーカー] 中断しました。もう一度開くと続きから遊べます！");
                return;
            }

            const sel = response.selection;

            if (session.duStatus === 'playing') {
                if (choiceSlots.includes(sel)) {
                    const idx = choiceSlots.indexOf(sel);
                    session.duPickedIndex = idx;
                    const pickedCard = session.duChoices[idx];
                    const dealerCard = session.duDealerCard;

                    player.playSound("item.book.page_turn");

                    if (pickedCard.value > dealerCard.value) {
                        session.currentReward *= 2;
                        session.duStatus = 'win';
                        player.playSound("random.levelup", { pitch: 1.2 });
                        player.sendMessage(`§a[ダブルアップ] 勝ち！ (${pickedCard.name}§a ＞ ${dealerCard.name}§a) 配当が §e${session.currentReward}${CURRENCY_UNIT} §aになった！`);
                    } else if (pickedCard.value === dealerCard.value) {
                        session.duStatus = 'draw';
                        player.playSound("note.pling", { pitch: 1.0 });
                        player.sendMessage(`§e[ダブルアップ] 引き分け！ (${pickedCard.name}§e ＝ ${dealerCard.name}§e) もう一回！`);
                    } else {
                        session.currentReward = 0;
                        session.duStatus = 'lose';
                        player.playSound("note.bass", { pitch: 0.6 });
                        player.sendMessage(`§c[ダブルアップ] 負け... (${pickedCard.name}§c ＜ ${dealerCard.name}§c) 獲得賞金は没収されました！`);
                    }
                    system.run(() => pokermainmenu(player, currentCost));
                    return;
                }

                if (sel === 17) {
                    addMoney(player, session.currentReward);
                    player.playSound("random.toast");
                    player.sendMessage(`§a[ダブルアップ] ${session.currentReward}${CURRENCY_UNIT} を受け取りました！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);
                    pokerSessions.delete(player.name);
                    return;
                }
            } else if (session.duStatus === 'win') {
                if (sel === 10) {
                    addMoney(player, session.currentReward);
                    player.playSound("random.toast");
                    player.sendMessage(`§a[ダブルアップ] ${session.currentReward}${CURRENCY_UNIT} を受け取りました！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);
                    pokerSessions.delete(player.name);
                    return;
                }
                if (sel === 17) {
                    player.playSound("item.book.page_turn");
                    setupDoubleUp(session);
                    system.run(() => pokermainmenu(player, currentCost));
                    return;
                }
            } else if (session.duStatus === 'draw' && sel === 17) {
                player.playSound("item.book.page_turn");
                setupDoubleUp(session);
                system.run(() => pokermainmenu(player, currentCost));
                return;
            } else if (session.duStatus === 'lose' && sel === 17) {
                // 敗北後の終了ボタン：セッション削除して画面を閉じる（再戦しない）
                pokerSessions.delete(player.name);
                player.sendMessage("§7[ポーカー] ゲームを終了しました。");
                return;
            }

            system.run(() => pokermainmenu(player, currentCost));
        });
        return;
    }

    // ==========================================
    // 【通常ポーカー画面】
    // ==========================================
    form.title(`§lポーカー台 (${currentCost}${CURRENCY_UNIT}卓 / 所持:${getMoney(player)}${CURRENCY_UNIT})`);
    form.pattern([
        'xxxxxxxxx',
        'x_x_x_x_x',
        'xxxxxxxxx',
    ], {
        x: { itemName: { rawtext: [{ text: "" }] }, texture: 'minecraft:black_stained_glass_pane' }
    });

    const cardSlots = [11, 12, 13, 14, 15];
    for (let i = 0; i < 5; i++) {
        const card = session.cards[i];
        const isHeld = session.holds[i];
        
        let lore = [];
        if (session.phase === 'select') {
            const statusText = isHeld ? '§a【キープ中 (固定)】' : '§e【交換対象】';
            lore = [`§r§7クリックしてキープを切替`, `§r状態: ${statusText}`];
        } else {
            lore = [`§r§7結果: ${session.lastResult}`];
        }
        
        const icon = isHeld ? 'minecraft:writable_book' : 'minecraft:paper';
        form.button(cardSlots[i], `§l${card.name}`, lore, icon, 1);
    }

    if (session.phase === 'result' && session.currentReward > 0) {
        form.button(
            9,
            '§l§6★ダブルアップに挑戦！',
            [
                `§r§e現在の獲得額: ${session.currentReward}${CURRENCY_UNIT}`,
                '§r§7勝てば2倍！負ければ0！'
            ],
            'minecraft:nether_star',
            1
        );
    }

    // ▼▼▼ 【追加】結果画面に「再度挑戦する」ボタンを配置 ▼▼▼
    if (session.phase === 'result') {
        form.button(
            10,
            '§l§a再度挑戦する',
            [
                `§r§eベット額: ${currentCost}${CURRENCY_UNIT}`,
                session.currentReward > 0 ? '§r§7(現在の賞金も自動受取されます)' : '§r§7すぐに次のゲームを開始します'
            ],
            'minecraft:repeating_command_block',
            1
        );
    }
    // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲

    let actionTitle = '';
    let actionLore = [];
    let actionIcon = 'minecraft:gold_ingot';

    if (session.phase === 'select') {
        actionTitle = '§l§4カード交換！';
        actionLore = ['§r§7選択していないカードを交換し、', '§r§7役を判定します'];
    } else {
        if (session.currentReward > 0) {
            actionTitle = '§l§2受け取って終了';
            actionLore = [
                `§r§a獲得: ${session.currentReward}${CURRENCY_UNIT}`,
                '§r§7クリックで賞金を受け取り終了します'
            ];
            actionIcon = 'minecraft:emerald';
        } else {
            actionTitle = '§l§7終了する';
            actionLore = [
                `§r§f結果: ${session.lastResult}`,
                '§r§7クリックでゲームを終了します',
                '§r§8(再戦時は新しいベット額を指定できます)'
            ];
            actionIcon = 'minecraft:barrier';
        }
    }
    form.button(17, actionTitle, actionLore, actionIcon, 1);

    form.show(player).then(response => {
        if (response.canceled) {
            // 結果発表後に×で閉じた場合は完全終了（賞金があれば自動付与）
            if (session.phase === 'result') {
                if (session.currentReward > 0) {
                    addMoney(player, session.currentReward);
                    player.playSound("random.toast");
                    player.sendMessage(`§a[ポーカー] ${session.currentReward}${CURRENCY_UNIT} を受け取りました！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);
                } else {
                    player.sendMessage("§7[ポーカー] ゲームを終了しました。");
                }
                pokerSessions.delete(player.name);
                return;
            }

            // カード選択中（交換前）に誤って閉じた場合のみ中断保存
            player.sendMessage("§e[ポーカー] 中断しました。もう一度開くと続きから遊べます！");
            return;
        }

        const selection = response.selection;

        if (session.phase === 'select' && cardSlots.includes(selection)) {
            const index = cardSlots.indexOf(selection);
            session.holds[index] = !session.holds[index];
            player.playSound("random.click", { pitch: session.holds[index] ? 1.4 : 0.9 });
            system.run(() => pokermainmenu(player, currentCost));
            return;
        }

        if (session.phase === 'result' && session.currentReward > 0 && selection === 9) {
            player.playSound("item.book.page_turn");
            setupDoubleUp(session);
            system.run(() => pokermainmenu(player, currentCost));
            return;
        }

        // ▼▼▼ 【追加】「再度挑戦する」ボタンが押されたときの処理 ▼▼▼
        if (session.phase === 'result' && selection === 10) {
            const currentMoney = getMoney(player);
            if (currentMoney < currentCost) {
                player.playSound("note.bass", { pitch: 0.7 });
                player.sendMessage(`§c[ポーカー] お金が足りません！（必要: ${currentCost}${CURRENCY_UNIT} / 所持: ${currentMoney}${CURRENCY_UNIT}）`);
                return;
            }

            // 獲得賞金がある場合は自動で受け取る
            if (session.currentReward > 0) {
                addMoney(player, session.currentReward);
            }

            // 新しいゲームの参加費を支払う
            addMoney(player, -currentCost);
            player.playSound("random.orb", { pitch: 1.2 });
            player.sendMessage(`§e[ポーカー] ${currentCost}${CURRENCY_UNIT} 支払って再挑戦！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);

            // セッションの状態をリセットして新しくカードを配る
            const deck = createShuffledDeck();
            const initialCards = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];

            session.deck = deck;
            session.cards = initialCards;
            session.holds = [false, false, false, false, false];
            session.phase = 'select';
            session.lastResult = '';
            session.currentReward = 0;
            session.duDealerCard = null;
            session.duChoices = [];
            session.duPickedIndex = -1;
            session.duStatus = '';

            system.run(() => pokermainmenu(player, currentCost));
            return;
        }
        // ▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲▲


        if (selection === 17) {
            if (session.phase === 'select') {
                player.playSound("item.book.page_turn");
                for (let i = 0; i < 5; i++) {
                    if (!session.holds[i]) {
                        session.cards[i] = session.deck.pop();
                    }
                }
                
                const result = evaluatePokerHand(session.cards);
                session.lastResult = result.name;
                session.phase = 'result';
                session.currentReward = currentCost * result.multiplier;

                if (session.currentReward > 0) {
                    player.playSound("random.levelup");
                    player.sendMessage(`§a[ポーカー] ${result.name}（${result.multiplier}倍） §e${session.currentReward}${CURRENCY_UNIT} 獲得権利！ダブルアップに挑戦できます！`);
                } else {
                    player.playSound("note.bass", { pitch: 0.7 });
                    player.sendMessage(`§c[ポーカー] ${result.name}... 残念！`);
                }

                system.run(() => pokermainmenu(player, currentCost));
            } else {
                // 結果画面の終了ボタン：賞金付与＆セッション削除してUIを閉じる
                if (session.currentReward > 0) {
                    addMoney(player, session.currentReward);
                    player.playSound("random.toast");
                    player.sendMessage(`§a[ポーカー] ${session.currentReward}${CURRENCY_UNIT} を受け取りました！（残高: ${getMoney(player)}${CURRENCY_UNIT}）`);
                } else {
                    player.sendMessage("§7[ポーカー] ゲームを終了しました。");
                }
                pokerSessions.delete(player.name);
            }
        }
    });
}

// カスタムコマンド登録 (bank)
server.system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:poker",
        description: "ソロポーカーを始めます - §b構文/poker <かけ額>",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [{ name: "cost", type: CustomCommandParamType.Integer}],
    },(origin, cost) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "プレイヤーのみ実行できます"
            };
        }

        // 省略された場合や10未満の数値が入力された場合は自動で10にする
        const validCost = (typeof cost === "number" && cost >= 10) ? cost : 10;

        system.run(() => {
            pokermainmenu(player, validCost);
        });

        return { status: CustomCommandStatus.Success };
    });
});

server.system.beforeEvents.startup.subscribe(ev => {
    // 1. ブラックジャックのモード選択肢をEnumとして登録
    ev.customCommandRegistry.registerEnum("haruneko:blackjack_mode", ["normal", "high_risk", "low_target"]);

    ev.customCommandRegistry.registerCommand({
        name: "haruneko:blackjack",
        description: "ブラックジャックを始めます - §b構文/blackjack [かけ額] [モード]",
        permissionLevel: server.CommandPermissionLevel.Any,
        mandatoryParameters: [],
        optionalParameters: [
            { name: "cost", type: CustomCommandParamType.Integer },
            { name: "mode", type: CustomCommandParamType.Enum, enumName: "haruneko:blackjack_mode" } // Enumを指定
        ],
    }, (origin, cost, mode) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "プレイヤーのみ実行できます"
            };
        }

        const validCost = (typeof cost === "number" && cost >= 10) ? cost : 10;
        const selectedMode = (typeof mode === "string") ? mode : "normal";

        system.run(() => {
            blackjackMainMenu(player, validCost, selectedMode);
        });

        return { status: CustomCommandStatus.Success };
    });
});



// カードの数値換算（J, Q, Kは10、Aは一旦11として計算）
function getCardValue(rank) {
    if (['J', 'Q', 'K'].includes(rank)) return 10;
    if (rank === 'A') return 11;
    return parseInt(rank, 10);
}


const blackjackSessions = new Map();


// ブラックジャックの合計点数を計算する（Aを1として扱う調整を含む）
function calculateHandTotal(cards) {
    let total = 0;
    let aces = 0;
    for (const card of cards) {
        total += card.value;
        if (card.rank === 'A') aces++;
    }
    while (total > 21 && aces > 0) {
        total -= 10;
        aces--;
    }
    return total;
}

/**
 * ブラックジャックのメインメニューを開く関数
 * @param {Player} player 
 * @param {number} cost 
 * @param {string} mode "normal" | "high_risk" | "low_target"
 */
export function blackjackMainMenu(player, cost = 10, mode = "normal") {
    let session = blackjackSessions.get(player.name);

    // 新規ゲーム開始時（セッションが存在しない場合のみ新しく作成）
    if (!session) {
        const currentMoney = getMoney(player);
        if (currentMoney < cost) {
            player.playSound("note.bass", { pitch: 0.7 });
            player.sendMessage(`§c[ブラックジャック] お金が足りません！（必要: ${cost}G / 所持: ${currentMoney}G）`);
            return;
        }

        addMoney(player, -cost);
        player.playSound("random.orb", { pitch: 1.2 });

        const deck = createShuffledDeck();
        session = {
            baseCost: cost, // 元の掛け金を保存しておく
            cost: cost,
            mode: mode, // モードを保存
            deck: deck,
            playerCards: [deck.pop(), deck.pop()],
            dealerCards: [deck.pop(), deck.pop()],
            phase: 'playing', // 'playing', 'dealer_turn', 'result'
            resultText: '',
            reward: 0,
            isFinished: false
        };
        blackjackSessions.set(player.name, session);
    }

    // モードごとの目標値やバースト値の設定
    const targetLimit = (session.mode === 'low_target') ? 16 : 21;
    const dealerStopLimit = (session.mode === 'high_risk') ? 19 : 17;

    const form = new ChestFormData('large'); // 6行の大型チェストUI
    
    let modeTitleName = "のーまる";
    if (session.mode === 'high_risk') modeTitleName = "§cHighRisk (3倍卓)";
    if (session.mode === 'low_target') modeTitleName = "§eLowTarget (目標16+3倍卓)";
    form.title(`§lBlackJack [${modeTitleName}] (${session.cost}G)`);

    // 背景の黒ガラスパネル
    form.pattern([
        'xxxxxxxxx',
        'x_______x',
        'x_______x',
        'x_______x',
        'x_______x',
        'xxxxxxxxx',
    ], {
        x: { itemName: { rawtext: [{ text: "" }] }, texture: 'minecraft:black_stained_glass_pane' }
    });

    const dealerTotal = session.phase === 'playing' 
        ? session.dealerCards[0].value 
        : calculateHandTotal(session.dealerCards);

    // ==========================================
    // 【ディーラーの手札表示エリア (上段)】
    // ==========================================
    form.button(
        4, 
        `§l§cディーラー合計: ${session.phase === 'playing' ? '??' : dealerTotal}`,
        [`§r§7勝負の相手 (停止基準: ${dealerStopLimit})`],
        'minecraft:player_head',
        Math.max(1, Math.min(64, dealerTotal))
    );

    for (let i = 0; i < session.dealerCards.length; i++) {
        const card = session.dealerCards[i];
        const isHidden = (session.phase === 'playing' && i === 1);
        const cardName = isHidden ? '§8[ ? ] 裏向きカード' : `§l${card.name}`;
        const icon = isHidden ? 'minecraft:book' : 'minecraft:paper';
        form.button(12 + i, cardName, ['§r§7ディーラーのカード'], icon, 1);
    }

    // ==========================================
    // 【プレイヤーの手札表示エリア (中段)】
    // ==========================================
    const playerTotal = calculateHandTotal(session.playerCards);
    
    form.button(
        40,
        `§l§eあなたの合計: ${playerTotal}`,
        [`§r§7${targetLimit}に近い方が勝ち！`],
        'minecraft:white_wool',
        Math.max(1, Math.min(64, playerTotal))
    );

    for (let i = 0; i < session.playerCards.length; i++) {
        const card = session.playerCards[i];
        form.button(28 + i, `§l${card.name}`, ['§r§7あなたの手札'], 'minecraft:paper', 1);
    }

    // ==========================================
    // 【操作ボタンエリア (下段)】
    // ==========================================
    if (session.phase === 'playing') {
        form.button(47, '§l§a＋ ヒット', ['§r§7カードをもう1枚引きます'], 'minecraft:emerald_block', 1);
        form.button(49, '§l§c■ スタンド', ['§r§7カードを確定し、ディーラーの番にします'], 'minecraft:redstone_block', 1);
        
        const canDouble = (session.playerCards.length === 2 && getMoney(player) >= session.baseCost);
        form.button(
            51, 
            canDouble ? '§l§6★ ダブルダウン' : '§8× ダブルダウン不可',
            canDouble ? [`§r§e追加で ${session.baseCost}G を賭け`, '§r§7カードを1枚だけ引いて勝負！'] : ['§r§c所持金不足 または 2枚目以外'],
            canDouble ? 'minecraft:gold_block' : 'minecraft:barrier',
            1
        );
    } 
    else if (session.phase === 'dealer_turn') {
        form.button(
            49,
            '§l§eディーラーにカードを引かせる',
            ['§r§7クリックしてディーラーの手札を進める'],
            'minecraft:yellow_wool',
            1
        );
    }
    else if (session.phase === 'result') {
        const playerTotal = calculateHandTotal(session.playerCards);
        
        form.button(
            40,
            `§l§f結果: ${session.resultText}`,
            [`§r§e獲得賞金: ${session.reward || 0}G`],
            session.reward > 0 ? 'minecraft:gold_ingot' : 'minecraft:barrier',
            Math.max(1, Math.min(64, playerTotal)) // ★ 勝ち・負けに関わらず、アイテムの個数をプレイヤーの合計点数にする
        );

        form.button(
            49,
            '§l§a再度挑戦する',
            [`§r§eベット額: ${session.baseCost}G`, '§r§7続けてもう一度遊ぶ'],
            'minecraft:repeating_command_block',
            1
        );
        form.button(
            53,
            '§l§7終了する',
            ['§r§7ゲームを終了して報酬を受け取る'],
            'minecraft:barrier',
            1
        );
    }

    form.show(player).then(response => {
        if (response.canceled) {
            if (session.phase === 'result') {
                // 結果画面で×を押した場合：報酬があれば自動付与して終了メッセージ
                if (session.reward > 0) {
                    addMoney(player, session.reward);
                }
                const profit = session.reward - session.cost;
                const profitText = profit >= 0 ? `§a+${profit}G` : `§c${profit}G`;
                player.sendMessage(`§7[ブラックジャック] ゲームを終了しました。\n§f勝敗: ${session.resultText} §7/ 損益: ${profitText} (残高: ${getMoney(player)}G)`);
                blackjackSessions.delete(player.name);
            } else {
                // プレイ中やディーラーターン途中で×を押した場合：没収せずセッションを保持して中断メッセージ
                player.sendMessage(`§e[ブラックジャック] ゲームを中断しました。もう一度開くと続きから遊べます！`);
            }
            return;
        }

        const sel = response.selection;

        if (session.phase === 'playing') {
            if (sel === 47) { // ヒット
                player.playSound("item.book.page_turn");
                session.playerCards.push(session.deck.pop());
                
                const currentTotal = calculateHandTotal(session.playerCards);
                if (currentTotal > targetLimit) {
                    session.phase = 'result';
                    session.reward = 0;
                    session.resultText = '§cバースト！(負け)';
                    player.playSound("note.bass", { pitch: 0.5 });
                }
                system.run(() => blackjackMainMenu(player, session.cost, session.mode));
                return;
            } 
            else if (sel === 49) { // スタンド
                player.playSound("random.levelup");
                session.phase = 'dealer_turn';

                let dealerTotal = calculateHandTotal(session.dealerCards);
                if (dealerTotal >= dealerStopLimit) {
                    resolveDealerTurnResult(player, session);
                }

                system.run(() => blackjackMainMenu(player, session.cost, session.mode));
                return;
            } 
            else if (sel === 51) { // ダブルダウン
                const currentMoney = getMoney(player);
                if (session.playerCards.length === 2 && currentMoney >= session.baseCost) {
                    addMoney(player, -session.baseCost);
                    session.cost += session.baseCost; // 賭け金にベースコストを追加
                    player.playSound("random.totem");

                    session.playerCards.push(session.deck.pop());
                    const currentTotal = calculateHandTotal(session.playerCards);

                    if (currentTotal > targetLimit) {
                        session.phase = 'result';
                        session.reward = 0;
                        session.resultText = '§cバースト！(負け)';
                    } else {
                        session.phase = 'dealer_turn';
                        let dealerTotal = calculateHandTotal(session.dealerCards);
                        if (dealerTotal >= dealerStopLimit) {
                            resolveDealerTurnResult(player, session);
                        }
                    }
                }
                system.run(() => blackjackMainMenu(player, session.cost, session.mode));
                return;
            }
        }
        else if (session.phase === 'dealer_turn') {
            if (sel === 49) { // ディーラーに1枚引かせる
                let dealerTotal = calculateHandTotal(session.dealerCards);

                if (dealerTotal < dealerStopLimit) {
                    player.playSound("item.book.page_turn");
                    session.dealerCards.push(session.deck.pop());
                    dealerTotal = calculateHandTotal(session.dealerCards);
                }

                if (dealerTotal >= dealerStopLimit) {
                    resolveDealerTurnResult(player, session);
                }

                system.run(() => blackjackMainMenu(player, session.cost, session.mode));
                return;
            }
        }
        else if (session.phase === 'result') {
            if (sel === 49) { // 再度挑戦する
                const originalCost = session.baseCost || cost;
                const currentMode = session.mode || mode;
                blackjackSessions.delete(player.name);
                system.run(() => blackjackMainMenu(player, originalCost, currentMode));
                return;
            } 
            else if (sel === 53) { // 終了するボタン
                if (session.reward > 0) {
                    addMoney(player, session.reward);
                }
                const profit = session.reward - session.cost;
                const profitText = profit >= 0 ? `§a+${profit}G` : `§c${profit}G`;
                player.sendMessage(`§7[ブラックジャック] ゲームを終了しました。\n§f勝敗: ${session.resultText} §7/ 損益: ${profitText} (残高: ${getMoney(player)}G)`);
                
                blackjackSessions.delete(player.name);
                return;
            }
        }

        system.run(() => blackjackMainMenu(player, session.cost, session.mode));
    });
}

// 勝敗判定（モードに応じた配当やルールを適用）
function resolveDealerTurnResult(player, session) {
    session.phase = 'result';
    let dealerTotal = calculateHandTotal(session.dealerCards);
    const playerTotal = calculateHandTotal(session.playerCards);
    const targetLimit = (session.mode === 'low_target') ? 16 : 21;
    const multiplier = (session.mode === 'high_risk') ? 3 : 2;

    if (playerTotal > targetLimit) {
        session.reward = 0;
        session.resultText = '§cバースト (敗北)';
        player.playSound("note.bass", { pitch: 0.5 });
        return;
    }

    if (dealerTotal > targetLimit) {
        session.reward = session.cost * multiplier;
        addMoney(player, session.reward);
        session.resultTest = '§aディーラーバースト (勝利！)';
        player.playSound("random.toast");
        return;
    }

    if (playerTotal > dealerTotal) {
        session.reward = session.cost * multiplier;
        addMoney(player, session.reward);
        session.resultTest = '§a勝利！';
        player.playSound("random.toast");
    } else if (playerTotal === dealerTotal) {
        session.reward = session.cost; 
        addMoney(player, session.reward);
        session.resultTest = '§e引き分け (返還)';
        player.playSound("note.pling");
    } else {
        session.reward = 0;
        session.resultTest = '§c負け...';
        player.playSound("note.bass");
    }
}


// 1. /scriptevent bump:count <ゲーマータグ> でスコアを加算する処理
system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (event.id !== "bump:count") return;

    const gamertag = event.message.trim();
    if (!gamertag) return;

    const countObj = world.scoreboard.getObjective("bump_count");
    if (countObj) {
        countObj.addScore(gamertag, 1);
    }

    const totalObj = world.scoreboard.getObjective("bump_count_total");
    if (totalObj) {
        totalObj.addScore(`§r${gamertag}`, 1);
    }
});

// 2. 1秒(20tick)ごとにオンラインのプレイヤーを確認し、スコアがあればインゴットを付与する処理
system.runInterval(() => {
    const countObj = world.scoreboard.getObjective("bump_count");
    const totalObj = world.scoreboard.getObjective("bump_count_total"); // 累計用スコアボードも取得
    if (!countObj) return;

    for (const player of world.getAllPlayers()) {
        const playerName = player.name;
        let score = 0;

        try {
            score = countObj.getScore(playerName) ?? 0;
        } catch {
            continue;
        }

        if (score >= 1) {
            // スコアを1減らす
            countObj.setScore(playerName, score - 1);

            // 累計スコア（§r<ゲーマータグ>）を取得
            let totalCount = 1;
            if (totalObj) {
                try {
                    totalCount = totalObj.getScore(`§r${playerName}`) ?? 1;
                } catch {
                    totalCount = 1;
                }
            }

            // haruneko:bump_ingot を1個付与（満杯なら足元にドロップ）
            try {
                const item = new ItemStack("haruneko:bump_ingot", 1);
                const container = player.getComponent("minecraft:inventory")?.container;
                if (container) {
                    const leftover = container.addItem(item);
                    if (leftover) {
                        player.dimension.spawnItem(leftover, player.location);
                    }
                }
                // メッセージに累計回数を表示
                player.sendMessage(`§4§l[運営] §bbumpしてくれてありがとう！バンプインゴットを上げるよ！§e(累計 ${totalCount} 回目)`);
            } catch (e) {
                console.warn(`アイテムの生成に失敗しました: ${e}`);
            }
        }
    }
}, 20);
system.beforeEvents.startup.subscribe((startupEvent) => {
    startupEvent.itemComponentRegistry.registerCustomComponent("haruneko:break_tools", {
        onMineBlock(customEvent) {
            const { itemStack, source } = customEvent;
            if (!itemStack || !source) return;

            // クリエイティブモードなら耐久度は減らさない
            if (source.getGameMode() === GameMode.Creative) return;

            const durabilityComp = itemStack.getComponent("minecraft:durability");
            if (!durabilityComp) return;

            // --- 耐久力（Unbreaking）エンチャントの計算 ---
            let unbreakingLevel = 0;
            const enchantable = itemStack.getComponent("minecraft:enchantable");
            if (enchantable) {
                const unbreaking = enchantable.getEnchantment("unbreaking");
                if (unbreaking) {
                    unbreakingLevel = unbreaking.level;
                }
            }

            // バニラ仕様の確率判定: 1 / (レベル + 1) の確率で耐久値が減る
            // 例: レベル3なら 1/4 (25%) の確率で減り、75% の確率で減らない
            if (unbreakingLevel > 0) {
                if (Math.random() >= 1 / (unbreakingLevel + 1)) {
                    // 耐久値が減らない当たりを引いたのでここで処理を終了
                    return;
                }
            }
            // ----------------------------------------------

            const equippable = source.getComponent("minecraft:equippable");
            if (!equippable) return;

            const nextDamage = durabilityComp.damage + 1;

            if (nextDamage >= durabilityComp.maxDurability) {
                // 最大耐久値を超えたらアイテムを破壊
                source.playSound("random.break");
                equippable.setEquipment("Mainhand", undefined);
            } else {
                // 元のアイテムの耐久値だけを書き換えてセット（他のエンチャントも維持）
                durabilityComp.damage = nextDamage;
                equippable.setEquipment("Mainhand", itemStack);
            }
        }
    });
});