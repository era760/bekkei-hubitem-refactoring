// @ts-nocheck
import * as server from '@minecraft/server';
import { world, system, CommandPermissionLevel, ItemStack, CustomCommandStatus, BlockComponentTypes, SignSide } from "@minecraft/server";
import { getMoney, addMoney } from "./utils.js";

const SLOT_CONFIG = {
    "debug": {
        buttons: [{ dimension: "overworld", x: 7, y: -5, z: 10, rotation: "180_degrees" }],
        patterns: ["PC", "100yen"],
        wins: [
            { result: ["PC", "PC", "PC"],         weight: 25 },
            { result: ["100yen", "100yen", "100yen"], weight: 10 }
        ],
        hazureWeight: 65,
        costItem: null,
        costMoney: 100
    },
    "PC": {  
        buttons: [
            { dimension: "overworld", x: -116, y: 65, z: 294, rotation: "0_degrees" },
            { dimension: "overworld", x: -110, y: 65, z: 294, rotation: "0_degrees" },
            { dimension: "overworld", x: -104, y: 65, z: 294, rotation: "0_degrees" }
        ],
        patterns: ["PC", "100yen"],
        wins: [
            { result: ["PC", "PC", "PC"],         weight: 25 },
            { result: ["100yen", "100yen", "100yen"], weight: 10 }
        ],
        hazureWeight: 65,
        costItem: { id: "haruneko:play_coin", count: 1 },
        costMoney: 0
    },
    "fishing": {    
        buttons: [
            { dimension: "overworld", x: -13, y: 64, z: -20, rotation: "180_degrees" },
            { dimension: "overworld", x: -7, y: 64, z: -20, rotation: "180_degrees" },
        ],
        "costMoney": 1000,
        "addStockAmount": 300,
        "phase1": {
            "patterns": [ "fishing_rod", "deepslate","salmon", "cod"],
            "weights": { "deepslate": 30, "fishing_rod": 15, "salmon": 10, "cod": 45 }
        },
        "phase2": {
            "patterns": ["cod", "salmon", "pufferfish", "jellyfish", "shark"],
            "weights": { "cod": 75, "salmon": 15, "pufferfish": 6, "jellyfish": 4, "shark": 1 },
            "multipliers": { "cod": 2, "salmon": 10, "pufferfish": 25, "jellyfish": 50, "shark": 1000 }
        }
    },
    "tensei": {    
        buttons: [
            { dimension: "overworld", x: 11, y: 63, z: -20, rotation: "180_degrees" },
            { dimension: "overworld", x: 11, y: 63, z: -32, rotation: "0_degrees" },
        ],
        "costMoney": 500,
        "phase1": {
            "patterns": ["waterbucket", "diamondsword", "badbottle"],
            "weights": [
                { res: "badbottle", weight: 40, multiplier: 1 },
                { res: "diamondsword",  weight: 20, multiplier: 2 },
                { res: "waterbucket",   weight: 10, multiplier: 4 }
            ]
        },
        "phase2": {
            "patterns": ["feather", "magma"],
            "weights": [
                { res: "feather", weight: 15, baseAmount: 10000 },
                { res: "magma",    weight: 85, baseAmount: 100 }
            ]
        }
    },
    "mini_fishing": {      
        buttons: [
            { dimension: "overworld", x: -6, y: 64, z: -33, rotation: "0_degrees" },
            { dimension: "overworld", x: -10, y: 64, z: -33, rotation: "0_degrees" },
            { dimension: "overworld", x: -14, y: 64, z: -33, rotation: "0_degrees" },
        ],
        "costMoney": 100,
        "addStockAmount": 30,
        "spinStockCost": 10,
        "phase1": {
            "patterns": ["fishing_rod", "deepslate", "salmon", "cod"],
            "weights": { "deepslate": 30, "fishing_rod": 15, "salmon": 10, "cod": 45 }
        },
        "phase2": {
            "patterns": ["cod", "salmon", "pufferfish", "jellyfish", "shark"],
            "weights": { "cod": 75, "salmon": 15, "pufferfish": 6, "jellyfish": 4, "shark": 1 },
            "multipliers": { "cod": 2, "salmon": 10, "pufferfish": 25, "jellyfish": 50, "shark": 1000 }
        }
    }
};
// --- 【1】魚スロット変数の下あたりに、転生スロット専用の記憶変数を追記 ---
let tenseiSlotStates = {}; // 転生スロットの進行状態を記憶する変数
// 実行中のリール結果を一時的に保存するグローバル変数
let savedSlotResults = {};

// すべての台（debug, PC, fishing）の内部ステータスを台ごとに完全隔離して保存するオブジェクト
let slotMachineStates = {};
let fishSlotStates = {}; // 魚スロット専用の複数台セーブデータ
// --- 【1】fishSlotStates のすぐ下あたりに、ミニ魚スロット専用の記憶変数を追記 ---
let miniFishSlotStates = {}; // ミニ魚スロット専用の複数台セーブデータ
// すべての台が現在回転中かどうかを個別で判定するためのフラグ管理オブジェクト
let slotActiveFlags = {};

// 魚スロット専用のステータスを取得、未初期化なら初期値をセットする関数
function getFishSlotState(machineIndex = 0) {
    if (!fishSlotStates[machineIndex]) {
        fishSlotStates[machineIndex] = {
            mode: "潜水モード", // "潜水モード" または "フィッシングモード"
            depth: 0,          // スコアボードに登録する深さ
            stock: 0           // 決定前の蓄積ストック金額（円）
        };
    }
    return fishSlotStates[machineIndex];
}
function getTenseiSlotState(machineIndex = 0) {
    if (!tenseiSlotStates[machineIndex]) {
        tenseiSlotStates[machineIndex] = {
            step: 1,           // 1=死亡理由決定前, 2=天国地獄決定前
            multiplier: 1,     // 死亡理由で決まった倍率
            reasonText: "未定"  // 看板に表示する死亡理由の文字
        };
    }
    return tenseiSlotStates[machineIndex];
}
function getMiniFishSlotState(machineIndex = 0) {
    if (!miniFishSlotStates[machineIndex]) {
        miniFishSlotStates[machineIndex] = {
            mode: "潜水モード", // "潜水モード" または "フィッシングモード"
            depth: 0,          // スコアボードに登録する深さ
            stock: 0           // 決定前の蓄積ストック金額（円）
        };
    }
    return miniFishSlotStates[machineIndex];
}

// --- ボタンインタラクト判定イベント ---
world.afterEvents.playerInteractWithBlock.subscribe((event) => {
    const block = event.block;
    const player = event.player;
    if (!block.typeId.includes("button")) return;

    const keys = Object.keys(SLOT_CONFIG);
    for (const slotName of keys) {
        const list = SLOT_CONFIG[slotName].buttons; // SLOT_CONFIGから取得
        if (!list) continue;

        for (let i = 0; i < list.length; i++) {
            const btn = list[i];
            if (block.location.x === btn.x &&
                block.location.y === btn.y &&
                block.location.z === btn.z &&
                block.dimension.id === `minecraft:${btn.dimension}`) {
                    
                    if (isOtherPlayerInterfering(player, slotName, i)) {
                        player.sendMessage(`§cこの台には他のプレイヤーが座っています！勝手に回せません。`);
                        player.runCommand("playsound note.bass @s ~ ~ ~ 0.5 0.5");
                        return;
                    }
                    
                    // 各スロットの起動関数へ
                    launchSlot(player, slotName, i);
                    return;
            }
        }
    }
});
// ボタンの位置と向きから、看板やリールの座標を自動計算する関数
function getSlotLayout(slotName, machineIndex) {
    const config = SLOT_CONFIG[slotName];
    const btn = config.buttons[machineIndex];
    const rotation = btn.rotation || "0_degrees";

    let dx = 1, dz = 0;
    switch (rotation) {
        case "0_degrees":   dx = 1; dz = 0; break;
        case "180_degrees": dx = -1; dz = 0; break;
        case "90_degrees":  dx = 0; dz = 1; break;
        case "270_degrees": dx = 0; dz = -1; break;
    }

    let multiplier = (slotName === "debug") ? -1 : 1;

    // リール位置の計算
    const y = btn.y + 1;
    const reels = {
        x1: btn.x - (dx * multiplier), y1: y, z1: btn.z - (dz * multiplier),
        x2: btn.x,                    y2: y, z2: btn.z,
        x3: btn.x + (dx * multiplier), y3: y, z3: btn.z + (dz * multiplier)
    };

    // 看板位置の計算（ボタンを基準に左右などに自動配置する場合の例）
    // 例：状態看板は左側(-dx)、ストック看板は右側(+dx)に置くルールにする場合
    const signs = {
        state: { x: btn.x - (dx * multiplier), y: btn.y, z: btn.z - (dz * multiplier) },
        stock: { x: btn.x + (dx * multiplier), y: btn.y, z: btn.z + (dz * multiplier) }
    };

    return { btn, rotation, reels, signs };
}
// 看板の文字を自動で書き換えるシステム
// 看板更新関数
function updateSlotSigns(slotName, machineIndex = 0) {
    const config = SLOT_CONFIG[slotName];
    if (!config || !config.signs || !config.signs[machineIndex]) return;

    const currentSigns = config.signs[machineIndex]; // SLOT_CONFIGから取得
    const overworld = world.getDimension ? world.getDimension("overworld") : world.getDimension("minecraft:overworld");

    // 魚スロット台（fishing）だった場合の専用看板テキスト書き換え処理
    if (slotName === "fishing") {
        const currentData = getFishSlotState(machineIndex);
        const config = SLOT_CONFIG["fishing"];

        try { // 魚スロット：【ステータス・深さ看板】
            const block = overworld.getBlock(currentSigns.state);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                let modeColor = currentData.mode === "潜水モード" ? "§b" : "§c🔥";
                sign.setText(
                    `§l§5[ 魚 ${machineIndex + 1}号台 ]\n` +
                    `§0状態: ${modeColor}${currentData.mode}\n` +
                    `§0現在の深さ: §d${currentData.depth}m\n` +
                    `§7(ボタンでリール始動)`
                );
            }
        } catch(e) {}

        try { // 魚スロット：【料金・確定ストック看板】
            const block = overworld.getBlock(currentSigns.stock);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                let priceText = currentData.mode === "潜水モード" ? `1回: ${config.costMoney}円` : "ストック消費";
                sign.setText(
                    `§l§e魚スロット設定\n` +
                    `§0${priceText}\n` +
                    `\n` +
                    `§l§4ストック: ${currentData.stock}円`
                );
            }
        } catch(e) {}
        return;
    }
    // --- 【2】updateSlotSigns 関数の先頭（fishing の if文 のすぐ下あたり）に割り込み追記 ---
    // ★ミニ魚スロット台（mini_fishing）だった場合の、専用看板テキスト書き換え処理
    if (slotName === "mini_fishing") {
        const overworld = world.getDimension ? world.getDimension("overworld") : world.getDimension("minecraft:overworld");
        const currentData = getMiniFishSlotState(machineIndex);
        const config = SLOT_CONFIG["mini_fishing"];

        try { // ミニ魚スロット：【ステータス・深さ看板】
            const block = overworld.getBlock(currentSigns.state);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                let modeColor = currentData.mode === "潜水モード" ? "§b" : "§c🔥";
                sign.setText(
                    `§l§3[ ﾐﾆ魚 ${machineIndex + 1}号台 ]\n` +
                    `§0状態: ${modeColor}${currentData.mode}\n` +
                    `§0現在の深さ: §d${currentData.depth}m\n` +
                    `§7(ボタンでリール始動)`
                );
            }
        } catch(e) {}

        try { // ミニ魚スロット：【料金・確定ストック看板】
            const block = overworld.getBlock(currentSigns.stock);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                let priceText = currentData.mode === "潜水モード" ? `1回: ${config.costMoney}円` : `ストック消費(-${config.spinStockCost}円)`;
                sign.setText(
                    `§l§eミニ魚設定\n` +
                    `§0${priceText}\n` +
                    `\n` +
                    `§l§4ストック: ${currentData.stock}円`
                );
            }
        } catch(e) {}
        return;
    }
    // ★転生スロット台（tensei）だった場合の、専用看板テキスト書き換え処理
    if (slotName === "tensei") {
        const overworld = world.getDimension ? world.getDimension("overworld") : world.getDimension("minecraft:overworld");
        const currentSigns = signs[machineIndex];
        const currentData = getTenseiSlotState(machineIndex);
        const config = SLOT_CONFIG["tensei"];
        if (!currentSigns || !currentData) return;

        try { // 転生スロット：【ステータス・進行度看板】
            const block = overworld.getBlock(currentSigns.state);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                let stepText = currentData.step === 1 ? "§b①死亡理由を抽選中" : "§c🔥②天国/地獄を選択中";
                sign.setText(
                    `§l§d[ 転生スロット ]\n` +
                    `${stepText}\n` +
                    `§0前世の理由: §4${currentData.reasonText}\n` +
                    `§0現在の倍率: §e${currentData.multiplier}倍`
                );
            }
        } catch(e) {}

        try { // 転生スロット：【料金看板】
            const block = overworld.getBlock(currentSigns.stock);
            const sign = block?.getComponent("minecraft:sign");
            if (sign) {
                sign.setText(
                    `§l§e転生設定\n` +
                    `§01回: ${config.costMoney}円\n` +
                    `\n` +
                    `§7(ボタンで魂を紡ぐ)`
                );
            }
        } catch(e) {}
        return;
    }

    // --- 通常台（debug, PC）の看板処理 ---
    const state = getSlotState(slotName, machineIndex);

    try { // ステータス看板の書き換え処理
        const block = overworld.getBlock(currentSigns.state);
        const sign = block?.getComponent("minecraft:sign");
        if (sign) {
            let modeText = "§7通常モード";
            if (state.renchanCount > 0) modeText = "§d🔥 連荘突入中！";
            else if (state.stage === 2) modeText = "§eチャンスゾーン";
            else if (state.stage === 3) modeText = "§cファイナルステージ";

            sign.setText(
                `§l§9[ ${slotName} ${machineIndex + 1}号台 ]\n` +
                `§0ステージ: §d${state.stage}\n` +
                `§0連荘残り: §c${state.renchanCount}回\n` +
                `${modeText}`
            );
        }
    } catch(e) {}

    try { // 料金・ストック看板の書き換え処理
        const block = overworld.getBlock(currentSigns.stock);
        const sign = block?.getComponent("minecraft:sign");
        if (sign) {
            const priceText = config.costMoney > 0 ? `${config.costMoney}円` : `${config.costItem.count}枚`;
            let footerText = `stock:${state.stockCount}`;
            if (state.isHoushutsu) footerText = "§c🔥 放出中！ 🔥";

            sign.setText(
                `§l§7${slotName}\n` +
                `§0${priceText}\n` +
                `\n` + 
                `§l§4${footerText}`
            );
        }
    } catch(e) {}
}

// 各個別リールの回転演出とブロックの設置を制御する関数
// ★完全修正：現在のステップ状態を正しく参照し、リール回転中も絵柄が絶対に混ざらないように修正！
function slotspin(player, slot_x, slot_y, slot_z, content, slotName, targetStructure, rotation, machineIndex = 0){
    let count = 0;
    let maxCount = 0;

// --- 【1】slotspin 関数内のパターン取得部分（先頭の if文）に追記 ---
// 既存の「if (slotName === "fishing") { ... }」のすぐ下あたりに追加します
let patterns = [];
if (slotName === "fishing") {
    const config = SLOT_CONFIG["fishing"];
    const currentData = getFishSlotState(machineIndex);
    patterns = currentData.mode === "潜水モード" ? config.phase1.patterns : config.phase2.patterns;
} 
else if (slotName === "mini_fishing") { // ★追加：ミニ魚のパターン切り替え
    const config = SLOT_CONFIG["mini_fishing"];
    const currentData = getMiniFishSlotState(machineIndex);
    patterns = currentData.mode === "潜水モード" ? config.phase1.patterns : config.phase2.patterns;
}
    else if (slotName === "tensei") { 
        const config = SLOT_CONFIG["tensei"];
        const currentData = getTenseiSlotState(machineIndex);
        
        // ★超重要修正：リール番号（content）ではなく、現在の【ステップ（モード）】を基準に配列を決定！
        // stepが1（通常時）なら3本すべてのリールが「死亡理由」になり、stepが2（ボーナス）なら3本すべてのリールが「天国地獄」になります。
        patterns = currentData.step === 1 ? config.phase1.patterns : config.phase2.patterns;
    } 
    else {
        const config = SLOT_CONFIG[slotName] || SLOT_CONFIG["debug"];
        patterns = config.patterns;
    }

    if (content === "1") maxCount = 10;
    else if (content === "2") maxCount = 20;
    else if (content === "3") maxCount = 30;

    let lookupTarget = targetStructure;
    if (Array.isArray(targetStructure)) {
        if (content === "1") lookupTarget = targetStructure[0];
        else if (content === "2") lookupTarget = targetStructure[1];
        else if (content === "3") lookupTarget = targetStructure[2];
    }

    let targetIndex = patterns.indexOf(lookupTarget);
    if (targetIndex === -1) targetIndex = 0;

    let loopSafety = 0;
    while ((maxCount % patterns.length) !== targetIndex && loopSafety < 100) {
        maxCount++;
        loopSafety++;
    }

    const intervalId = system.runInterval(() => {
        const index = count % patterns.length;
        const currentStructure = patterns[index];

        player.runCommand(`structure load ${currentStructure} ${slot_x} ${slot_y} ${slot_z} ${rotation}`);
        
        if (count >= maxCount) {
            system.clearRun(intervalId);

            const resultKey = `${slotName}_${machineIndex}`;
            if (!savedSlotResults[resultKey]) {
                savedSlotResults[resultKey] = {};
            }

            savedSlotResults[resultKey][content] = currentStructure;
            if (content === "3") {
                setSlotActive(slotName, machineIndex, false); // 回転中フラグを解除
                checkSlotResult(player, slotName, machineIndex); // 確定結果判定へ
            }
            return;
        }
        count++;
    }, 1);
}


// 料金の徴収、台のモードに応じた確率（重み）の変動、裏でのランダム抽選を行うメイン制御関数
function startSlot(player, slotName, x1, y1, z1, x2, y2, z2, x3, y3, z3, rotation, machineIndex = 0) {
    if (isSlotActive(slotName, machineIndex)) {
        player.sendMessage("§cこのスロットは現在回転中です！止まるまでお待ちください。");
        player.runCommand("playsound random.click @s ~ ~ ~ 0.5 0.5");
        return;
    }

    // ★魚スロット台（fishing）だった場合の専用起動ロジック
    if (slotName === "fishing") {
        const config = SLOT_CONFIG["fishing"];
        let finalResult = [];
        const currentData = getFishSlotState(machineIndex);

        if (currentData.mode === "潜水モード") {
            const currentMoney = getMoney(player);
            if (currentMoney < config.costMoney) {
                player.sendMessage(`§c所持金が足りません！開始するには §e${config.costMoney}円§c 必要です。(現在: ${currentMoney}円)`);
                player.runCommand("playsound note.bass @s");
                return;
            }
            addMoney(player, -config.costMoney);
            player.sendMessage(`§b§l[魚 ${machineIndex + 1}号台] §e${config.costMoney}円§bを支払って潜水リールを開始しました！`);
            
            setSlotActive(slotName, machineIndex, true);

            // ★超重要修正：不具合の原因だった動的配列作成を廃止し、設定から直接、確実に順序が保証された配列を生成！
            const pool = [
                { res: "deepslate", weight: config.phase1.weights["deepslate"] },
                { res: "fishing_rod", weight: config.phase1.weights["fishing_rod"] },
                { res: "salmon", weight: config.phase1.weights["salmon"] },
                { res: "cod", weight: config.phase1.weights["cod"] }
            ];
            
            const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
            let random = Math.floor(Math.random() * totalWeight);
            
            // 正しいインデックス（[0]）で初期値をセットし、安全にループ処理を行います
            let selectedResult = pool[0].res;
            for (const item of pool) {
                if (random < item.weight) { 
                    selectedResult = item.res; 
                    break; 
                }
                random -= item.weight;
            }

            finalResult = [selectedResult, selectedResult, selectedResult];
        } 
        else if (currentData.mode === "フィッシングモード") {
            if (currentData.stock < 100) {
                player.sendMessage(`§cストックが足りません！ゲームを終了し潜水モードに戻ります。`);
                currentData.mode = "潜水モード";
                currentData.stock = 0;
                currentData.depth = 0;
                updateSlotSigns(slotName, machineIndex);
                return;
            }
            
            currentData.stock -= 100;
            setSlotActive(slotName, machineIndex, true);
            player.sendMessage(`§e[${machineIndex + 1}号台] ストックを消費してリールを始動！ (残り: ${currentData.stock}円)`);

            // ★超重要修正：フィッシングモード側も、確実にデータが並ぶ安全な固定配列に修正！
            const pool = [
                { res: "cod", weight: config.phase2.weights["cod"] },
                { res: "salmon", weight: config.phase2.weights["salmon"] },
                { res: "pufferfish", weight: config.phase2.weights["pufferfish"] },
                { res: "jellyfish", weight: config.phase2.weights["jellyfish"] },
                { res: "shark", weight: config.phase2.weights["shark"] }
            ];
            
            const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
            let random = Math.floor(Math.random() * totalWeight);
            
            let selectedResult = pool[0].res;
            for (const item of pool) {
                if (random < item.weight) { 
                    selectedResult = item.res; 
                    break; 
                }
                random -= item.weight;
            }

            if (selectedResult === "cod") {
                while (true) {
                    const r1 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    const r2 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    const r3 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    if (!(r1 === r2 && r2 === r3)) {
                        finalResult = [r1, r2, r3];
                        break;
                    }
                }
            } else {
                finalResult = [selectedResult, selectedResult, selectedResult];
            }
        }

        updateSlotSigns(slotName, machineIndex);
        // 【★修正】リールごとに配列から1つずつデータを取り出して引数に渡す (finalResult[0], [1], [2])
        slotspin(player, x1, y1, z1, "1", slotName, finalResult[0], rotation, machineIndex);
        slotspin(player, x2, y2, z2, "2", slotName, finalResult[1], rotation, machineIndex);
        slotspin(player, x3, y3, z3, "3", slotName, finalResult[2], rotation, machineIndex);
        return;
    }
    // --- 【2】startSlot 関数内（if (slotName === "fishing") { ... return; }）のすぐ下あたりに丸ごと割り込み追記 ---
    // ★追加：ミニ魚スロット台（mini_fishing）だった場合の起動・個別確率抽選ロジック
    if (slotName === "mini_fishing") {
        const config = SLOT_CONFIG["mini_fishing"];
        let finalResult = [];
        const currentData = getMiniFishSlotState(machineIndex); // ミニ魚専用のデータを参照

        if (currentData.mode === "潜水モード") {
            const currentMoney = getMoney(player);
            if (currentMoney < config.costMoney) { // 100円チェック
                player.sendMessage(`§c所持金が足りません！開始するには §e${config.costMoney}円§c 必要です。(現在: ${currentMoney}円)`);
                player.runCommand("playsound note.bass @s");
                return;
            }
            addMoney(player, -config.costMoney); // 100円消費
            player.sendMessage(`§b§l[ﾐﾆ魚 ${machineIndex + 1}号台] §e${config.costMoney}円§bを支払って潜水リールを開始しました！`);
            
            setSlotActive(slotName, machineIndex, true);

            // 潜水モード（Phase1）の重み付き簡易抽選
            const pool = [
                { res: "deepslate", weight: config.phase1.weights["deepslate"] },
                { res: "fishing_rod", weight: config.phase1.weights["fishing_rod"] },
                { res: "salmon", weight: config.phase1.weights["salmon"] },
                { res: "cod", weight: config.phase1.weights["cod"] }
            ];
            
            const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
            let random = Math.floor(Math.random() * totalWeight);
            
            let selectedResult = pool[0].res;
            for (const item of pool) {
                if (random < item.weight) { selectedResult = item.res; break; }
                random -= item.weight;
            }

            finalResult = [selectedResult, selectedResult, selectedResult];
        } 
        else if (currentData.mode === "フィッシングモード") {
            if (currentData.stock < config.spinStockCost) { // 10円チェック
                player.sendMessage(`§cストックが足りません！ゲームを終了し潜水モードに戻ります。`);
                currentData.mode = "潜水モード";
                currentData.stock = 0;
                currentData.depth = 0;
                updateSlotSigns(slotName, machineIndex);
                return;
            }
            
            currentData.stock -= config.spinStockCost; // 10円消費
            setSlotActive(slotName, machineIndex, true);
            player.sendMessage(`§e[${machineIndex + 1}号台] ストックを消費してリールを始動！ (残り: ${currentData.stock}円)`);

            // フィッシングモード（Phase2）の重み付き簡易抽選
            const pool = [
                { res: "cod", weight: config.phase2.weights["cod"] },
                { res: "salmon", weight: config.phase2.weights["salmon"] },
                { res: "pufferfish", weight: config.phase2.weights["pufferfish"] },
                { res: "jellyfish", weight: config.phase2.weights["jellyfish"] },
                { res: "shark", weight: config.phase2.weights["shark"] }
            ];
            
            const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
            let random = Math.floor(Math.random() * totalWeight);
            
            let selectedResult = pool[0].res;
            for (const item of pool) {
                if (random < item.weight) { selectedResult = item.res; break; }
                random -= item.weight;
            }

            if (selectedResult === "cod") {
                while (true) {
                    const r1 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    const r2 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    const r3 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                    if (!(r1 === r2 && r2 === r3)) {
                        finalResult = [r1, r2, r3];
                        break;
                    }
                }
            } else {
                finalResult = [selectedResult, selectedResult, selectedResult];
            }
        }

        updateSlotSigns(slotName, machineIndex);
        slotspin(player, x1, y1, z1, "1", slotName, finalResult[0], rotation, machineIndex);
        slotspin(player, x2, y2, z2, "2", slotName, finalResult[1], rotation, machineIndex);
        slotspin(player, x3, y3, z3, "3", slotName, finalResult[2], rotation, machineIndex);
        return;
    }
        // ★追加：転生スロット台（tensei）だった場合の起動・リール演出・個別確率抽選ロジック
        if (slotName === "tensei") {
            const config = SLOT_CONFIG["tensei"];
            const currentData = getTenseiSlotState(machineIndex);
            let finalResult = [];
    
            // ★修正：通常時・ボーナス中に関わらず、転生スロット起動時は一律でプレイ料金（500円）を徴収する
            const currentMoney = getMoney(player);
            if (currentMoney < config.costMoney) {
                player.sendMessage(`§c所持金が足りません！転生するには §e${config.costMoney}円§c 必要です。(現在: ${currentMoney}円)`);
                player.runCommand("playsound note.bass @s");
                return;
            }
            addMoney(player, -config.costMoney);
            player.sendMessage(`§d§l[転生 ${machineIndex + 1}号台] §e${config.costMoney}円§dを支払い、魂の選別を開始しました...`);
            
            setSlotActive(slotName, machineIndex, true);
    
            // --- 【フェーズ1：死亡理由ステージ（通常時）】 ---
            if (currentData.step === 1) {
                // 死亡理由（Phase1）の重み付き簡易抽選
                const pool1 = [
                    { res: "badbottle", weight: config.phase1.weights.find(w => w.res === "badbottle")?.weight || 40 },
                    { res: "diamondsword", weight: config.phase1.weights.find(w => w.res === "diamondsword")?.weight || 20 },
                    { res: "waterbucket", weight: config.phase1.weights.find(w => w.res === "waterbucket")?.weight || 10 },
                    { res: "hazure", weight: 50 } // 通常のハズレ枠
                ];
                
                const totalWeight1 = pool1.reduce((sum, item) => sum + item.weight, 0);
                let rand1 = Math.floor(Math.random() * totalWeight1);
                let selectedResult = pool1[0].res;
                for (const item of pool1) {
                    if (rand1 < item.weight) { selectedResult = item.res; break; }
                    rand1 -= item.weight;
                }
    
                // 当選役（ボトル・剣・バケツ）を引いた場合は3リール綺麗に揃える
                if (selectedResult !== "hazure") {
                    finalResult = [selectedResult, selectedResult, selectedResult];
                } else {
                    // ハズレの時は3つのリールすべてに死亡理由アイテムだけをバラバラにセット
                    while (true) {
                        const r1 = config.phase1.patterns[Math.floor(Math.random() * config.phase1.patterns.length)];
                        const r2 = config.phase1.patterns[Math.floor(Math.random() * config.phase1.patterns.length)];
                        const r3 = config.phase1.patterns[Math.floor(Math.random() * config.phase1.patterns.length)];
                        if (!(r1 === r2 && r2 === r3)) {
                            finalResult = [r1, r2, r3];
                            break;
                        }
                    }
                }
            } 
            // --- 【フェーズ2：転生先ステージ（ボーナス中・1回500円）】 ---
            else if (currentData.step === 2) {
                player.sendMessage(`§d§l[ボーナス] 魂の行く末を決めるリールを始動しました！`);
    
                // 天国・地獄（Phase2）の重み付き簡易抽選
                const pool2 = [
                    { res: "feather", weight: config.phase2.weights.find(w => w.res === "feather")?.weight || 15 },
                    { res: "magma", weight: config.phase2.weights.find(w => w.res === "magma")?.weight || 85 },
                    { res: "hazure", weight: 60 } // 天国地獄のバラバラハズレ枠
                ];
    
                const totalWeight2 = pool2.reduce((sum, item) => sum + item.weight, 0);
                let rand2 = Math.floor(Math.random() * totalWeight2);
                let selectedResult2 = pool2[0].res;
                for (const item of pool2) {
                    if (rand2 < item.weight) { selectedResult2 = item.res; break; }
                    rand2 -= item.weight;
                }
    
                // 天国（羽）または地獄（マグマ）に当選したら3リールビシッと揃える
                if (selectedResult2 !== "hazure") {
                    finalResult = [selectedResult2, selectedResult2, selectedResult2];
                } else {
                    // ハズレの時は3つのリールすべてに天国地獄アイテムだけをバラバラにセット
                    while (true) {
                        const r1 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                        const r2 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                        const r3 = config.phase2.patterns[Math.floor(Math.random() * config.phase2.patterns.length)];
                        if (!(r1 === r2 && r2 === r3)) {
                            finalResult = [r1, r2, r3];
                            break;
                        }
                    }
                }
            }
    
            updateSlotSigns(slotName, machineIndex);
            slotspin(player, x1, y1, z1, "1", slotName, finalResult, rotation, machineIndex);
            slotspin(player, x2, y2, z2, "2", slotName, finalResult, rotation, machineIndex);
            slotspin(player, x3, y3, z3, "3", slotName, finalResult, rotation, machineIndex);
            return;
        }
    
    
    // --- 既存の通常スロット（debug, PC）の起動ロジック ---
    const config = SLOT_CONFIG[slotName];
    if (!config) return;

    if (config.costMoney && config.costMoney > 0) {
        const currentMoney = getMoney(player);
        if (currentMoney < config.costMoney) {
            player.sendMessage(`§c所持金が足りません！開始するには §e${config.costMoney}円§c 必要です。(現在: ${currentMoney}円)`);
            player.runCommand("playsound note.bass @s");
            return;
        }
        addMoney(player, -config.costMoney);
        player.sendMessage(`§a§l[${slotName} ${machineIndex + 1}号台] §e${config.costMoney}円§aを支払って開始しました！`);
    }

    if (config.costItem) {
        const container = player.getComponent("minecraft:inventory")?.container;
        if (!container) return;
        
        let totalCount = 0;
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && item.typeId === config.costItem.id) totalCount += item.amount;
        }
        
        if (totalCount < config.costItem.count) {
            player.sendMessage(`§cアイテムが足りません！開始するにはプレイコインが${config.costItem.count}枚必要です。`);
            player.runCommand("playsound note.bass @s");
            return;
        }
        
        player.runCommand(`clear @s ${config.costItem.id} 0 ${config.costItem.count}`);
        player.sendMessage(`§e§l[${slotName} ${machineIndex + 1}号台] コインを支払って開始しました！`);
    }

    setSlotActive(slotName, machineIndex, true);

    let currentWins = [...config.wins];
    let currentHazureWeight = config.hazureWeight;
    const state = getSlotState(slotName, machineIndex);

    if (slotName === "debug") {
        if (state.isHoushutsu) {
            currentWins = currentWins.map(w => ({ ...w, weight: w.weight * 5 }));
            currentHazureWeight = 10;
        } else if (state.renchanCount > 0) {
            currentWins = currentWins.map(w => ({ ...w, weight: w.weight * 3 }));
            currentHazureWeight = Math.floor(currentHazureWeight / 2);
        } else if (state.stage === 2) {
            currentWins = currentWins.map(w => ({ ...w, weight: w.weight * 1.5 }));
        } else if (state.stage === 3) {
            currentWins = currentWins.map(w => ({ ...w, weight: w.weight * 4 }));
            currentHazureWeight = 10;
        }
    }

    let finalResult = [];
    let pool = [];
    for (const win of currentWins) {
        pool.push({ type: "win", data: win.result, weight: win.weight });
    }
    pool.push({ type: "hazure", weight: currentHazureWeight });

    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.floor(Math.random() * totalWeight);
    let selectedGroup = pool;

    for (const item of pool) {
        if (random < item.weight) { selectedGroup = item; break; }
        random -= item.weight;
    }
    if (selectedGroup.type === "win") {
        finalResult = selectedGroup.data;
    } else {
        while (true) {
            const r1 = config.patterns[Math.floor(Math.random() * config.patterns.length)];
            const r2 = config.patterns[Math.floor(Math.random() * config.patterns.length)];
            const r3 = config.patterns[Math.floor(Math.random() * config.patterns.length)];
            if (!(r1 === r2 && r2 === r3)) {
                finalResult = [r1, r2, r3];
                break;
            }
        }
        
        if (slotName === "debug") {
            state.stockCount++;
            if (!state.isHoushutsu && state.stockCount >= 5 && Math.random() < 0.10) {
                state.isHoushutsu = true;
                world.sendMessage(`§c§l【警報】デバッグスロット ${machineIndex + 1}号台 がストック放出モードを検知！`);
            }
            if (state.renchanCount === 0 && state.stage > 1 && !state.isHoushutsu) {
                player.sendMessage("§7ハズレたため、この台はステージ1に戻ってしまいました...");
                state.stage = 1;
            }
        }
    }

    if (slotName === "debug" && state.renchanCount > 0) {
        state.renchanCount--;
    }

    updateSlotSigns(slotName, machineIndex);
    // 【★修正】こちらも同様に、各リール独立して配列の値 (finalResult[0], [1], [2]) を渡すように修正
    slotspin(player, x1, y1, z1, "1", slotName, finalResult[0], rotation, machineIndex);
    slotspin(player, x2, y2, z2, "2", slotName, finalResult[1], rotation, machineIndex);
    slotspin(player, x3, y3, z3, "3", slotName, finalResult[2], rotation, machineIndex);
}


// 最終リザルト判定関数
// ★修正：すべての台（debug, PC, fishing）の払い戻し、アイテム付与、確変、モード降格処理を完全に独立管理化
function checkSlotResult(player, slotName, machineIndex = 0) {
    const resultKey = `${slotName}_${machineIndex}`;
    const slot = savedSlotResults[resultKey];
    if (!slot) return;

    const r1 = slot["1"];
    const r2 = slot["2"];
    const r3 = slot["3"];

    // ★魚スロット台（fishing）の判定処理
    if (slotName === "fishing") {
        const config = SLOT_CONFIG["fishing"];
        const currentData = getFishSlotState(machineIndex);

        if (currentData.mode === "潜水モード") {
            if (r1 === "deepslate") {
                currentData.depth += 10;
                currentData.stock += config.addStockAmount;
                player.sendMessage(`§b[魚 ${machineIndex + 1}号台] 下層へ到達！ 深さ: §d${currentData.depth}m §b/ ストック: §e+${config.addStockAmount}円 (累計:${currentData.stock}円)`);
                player.runCommand("playsound random.orb @s");
            } 
            else if (r1 === "fishing_rod") {
                if (currentData.stock <= 0) {
                    player.sendMessage("§cストックがありません！まだ決定できません。深く潜りましょう！");
                    player.runCommand("playsound note.bass @s");
                } else {
                    currentData.mode = "フィッシングモード";
                    player.sendMessage(`§6§l【決定】魚 ${machineIndex + 1}号台の深さがロックされました！フィッシングモードを開始します！`);
                    player.sendMessage(`§b確定値: ${currentData.depth}m / 現在のストック総額: ${currentData.stock}円`);
                    player.runCommand("playsound random.levelup @s");
                    
                    try {
                        let objective = world.scoreboard.getObjective("depth");
                        if (!objective) {
                            objective = world.scoreboard.addObjective("depth", "潜った深さ");
                        }
                        objective.setScore(player, currentData.depth);
                    } catch (e) {
                        player.sendMessage("§cスコアボードの更新に失敗しました。");
                    }
                }
            } 
            else if (r1 === "salmon") {
                addMoney(player, config.costMoney);
                player.sendMessage(`§a鮭を釣り上げた！プレイ料金が払い戻されました (+${config.costMoney}円)`);
                player.runCommand("playsound random.burp @s");
            } 
            else {
                player.sendMessage("§c進まない！ハズレを引いたためお金だけが消費された...");
                player.runCommand("playsound random.break @s");
            }
        } 
        else if (currentData.mode === "フィッシングモード") {
            // 3つのリールがすべて同じ魚（鮭・フグ・クラゲ・サメ）のときだけヒット（大当たり）
            if (r1 === r2 && r2 === r3) {
                const multiplier = config.phase2.multipliers[r1] || 1;
                // 既存の const baseStock = currentData.stock + 100; を以下に書き換え
                const baseStock = currentData.stock + (config.costMoney / 10); // 減算された100円を正確に足し戻す
                const winAmount = baseStock * multiplier;

                addMoney(player, winAmount); // お金を払い戻し

                // ★完全修正：判定文字を大文字から小文字の "shark" に修正し、確実に検知できるように補正！
                if (r1 === "shark") {
                    // 1. サーバー全体へのアナウンス
                    world.sendMessage(`\n§6§l【🦈サメ当選🦈】§e${player.name}§6§l が魚スロットで伝説の§4§lホホジロサメ(1,000倍)§6§lを一本釣り！！！\n§d§l蓄積されたストックが大爆発し、見事 §e§l一撃 ${winAmount}円§d§l を獲得しました！！！\n`);
                    
                    // 2. 当選プレイヤーの画面中央に巨大文字を表示（タイトルジャック）
                    player.runCommand(`title @s times 4 100 10`);
                    player.runCommand(`title @s subtitle §e§lホホジロサメ一本釣り！ §d§l一撃 §6§l${winAmount}円 §r§d§l獲得！`);
                    player.runCommand(`title @s title §6§l【🦈SHARK HIT!!🦈】`);

                    // 3. 周囲のプレイヤーへのタイトル表示（嫉妬の嵐）
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] times 4 100 10`);
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] subtitle §e${player.name}§fが§4サメ§fを釣り上げ§e${winAmount}円§fを獲得！`);
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] title §e§l【サメ当選を検知】`);

                    // 5. カジノ中に響き渡る重低音サウンドミックス
                    player.runCommand(`execute at @s run playsound mob.enderdragon.growl @a ~ ~ ~ 2 0.5`);
                    player.runCommand(`execute at @s run playsound random.explode @a ~ ~ ~ 2 0.5`);

                    // 6. テンポと音程が超高速で跳ね上がるレベルアップ音15連打
                    for (let i = 0; i < 15; i++) {
                        system.runTimeout(() => {
                            player.runCommand(`execute at @s run playsound random.levelup @a ~ ~ ~ 1.5 ${0.5 + (i * 0.1)}`);
                        }, i * 2);
                    }

                    // 7. 大量の星とハートが溢れ出るパーティクル演出
                    for (let i = 0; i < 5; i++) {
                        system.runTimeout(() => {
                            player.runCommand(`execute at @s run particle minecraft:totem_particle ~ ~1 ~ `);
                            player.runCommand(`execute at @s run particle minecraft:heart_particle ~ ~2 ~ `);
                        }, i * 10);
                    }
                } 
                // サメ以外の通常の当たり（シャケ・フグ・クラゲ）のときのシンプルな演出
                else {
                    player.sendMessage(`§6§l【ヒット！】 [魚 ${machineIndex + 1}号台] で §e${r1}§f を釣り上げました！`);
                    player.sendMessage(`§d当選倍率: §l${multiplier}倍 §r§d/ 払い戻し賞金: §e${winAmount}円§d！！`);
                    player.runCommand("playsound random.levelup @s");
                }

                player.sendMessage(`§7魚 ${machineIndex + 1}号台は大物が釣れたため、通常の潜水モードに戻ります。`);
                currentData.mode = "潜水モード";
                currentData.stock = 0;
                currentData.depth = 0;
            } 
            else {
                player.sendMessage("§c残念！何もヒットしなかった...");
                player.runCommand("playsound random.break @s");

                if (currentData.stock < 100) {
                    player.sendMessage(`§7魚 ${machineIndex + 1}号台はストックが尽きたため、通常の潜水モードに戻ります。`);
                    currentData.mode = "潜水モード";
                    currentData.stock = 0;
                    currentData.depth = 0;
                }
            }
        }
    }
    // --- 【3】checkSlotResult 関数内（if (slotName === "fishing") { ... return; }）のすぐ下あたりに丸ごと割り込み追記 ---
    // ★追加：ミニ魚スロット台（mini_fishing）の停止結果・払い戻し判定処理
    if (slotName === "mini_fishing") {
        const config = SLOT_CONFIG["mini_fishing"];
        const currentData = getMiniFishSlotState(machineIndex);

        if (currentData.mode === "潜水モード") {
            if (r1 === "deepslate") {
                currentData.depth += 10;
                currentData.stock += config.addStockAmount; // +50円
                player.sendMessage(`§b[ﾐﾆ魚 ${machineIndex + 1}号台] 下層へ到達！ 深さ: §d${currentData.depth}m §b/ ストック: §e+${config.addStockAmount}円 (累計:${currentData.stock}円)`);
                player.runCommand("playsound random.orb @s");
            } 
            else if (r1 === "fishing_rod") {
                if (currentData.stock <= 0) {
                    player.sendMessage("§cストックがありません！まだ決定できません。深く潜りましょう！");
                    player.runCommand("playsound note.bass @s");
                } else {
                    currentData.mode = "フィッシングモード";
                    player.sendMessage(`§6§l【決定】ﾐﾆ魚 ${machineIndex + 1}号台の深さがロックされました！フィッシングモードを開始します！`);
                    player.sendMessage(`§b確定値: ${currentData.depth}m / 現在のストック総額: ${currentData.stock}円`);
                    player.runCommand("playsound random.levelup @s");
                    
                    try {
                        let objective = world.scoreboard.getObjective("depth");
                        if (!objective) {
                            objective = world.scoreboard.addObjective("depth", "潜った深さ");
                        }
                        objective.setScore(player, currentData.depth);
                    } catch (e) {
                        player.sendMessage("§cスコアボードの更新に失敗しました。");
                    }
                }
            } 
            else if (r1 === "salmon") {
                addMoney(player, config.costMoney); // 100円返金
                player.sendMessage(`§a鮭を釣り上げた！プレイ料金が払い戻されました (+${config.costMoney}円)`);
                player.runCommand("playsound random.burp @s");
            } 
            else {
                player.sendMessage("§c進まない！ハズレを引いたためお金だけが消費された...");
                player.runCommand("playsound random.break @s");
            }
        } 
        else if (currentData.mode === "フィッシングモード") {
            // 3つのリールがすべて同じ魚（鮭・フグ・クラゲ・サメ）のときだけヒット（大当たり）
            if (r1 === r2 && r2 === r3) {
                const multiplier = config.phase2.multipliers[r1] || 1;
                // 既存の const baseStock = currentData.stock + 100; を以下に書き換え
                const baseStock = currentData.stock + config.spinStockCost; // 減算された10円を正確に足し戻す
                const winAmount = baseStock * multiplier;

                addMoney(player, winAmount); // お金を払い戻し

                // ★完全修正：判定文字を大文字から小文字の "shark" に修正し、確実に検知できるように補正！
                if (r1 === "shark") {
                    // 1. サーバー全体へのアナウンス
                    world.sendMessage(`\n§6§l【🦈サメ当選🦈】§e${player.name}§6§l が魚スロットで伝説の§4§lホホジロサメ(1,000倍)§6§lを一本釣り！！！\n§d§l蓄積されたストックが大爆発し、見事 §e§l一撃 ${winAmount}円§d§l を獲得しました！！！\n`);
                    
                    // 2. 当選プレイヤーの画面中央に巨大文字を表示（タイトルジャック）
                    player.runCommand(`title @s times 4 100 10`);
                    player.runCommand(`title @s subtitle §e§lホホジロサメ一本釣り！ §d§l一撃 §6§l${winAmount}円 §r§d§l獲得！`);
                    player.runCommand(`title @s title §6§l【🦈SHARK HIT!!🦈】`);

                    // 3. 周囲のプレイヤーへのタイトル表示（嫉妬の嵐）
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] times 4 100 10`);
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] subtitle §e${player.name}§fが§4サメ§fを釣り上げ§e${winAmount}円§fを獲得！`);
                    player.runCommand(`execute at @s run title @a[r=30,rm=1] title §e§l【サメ当選を検知】`);

                    // 5. カジノ中に響き渡る重低音サウンドミックス
                    player.runCommand(`execute at @s run playsound mob.enderdragon.growl @a ~ ~ ~ 2 0.5`);
                    player.runCommand(`execute at @s run playsound random.explode @a ~ ~ ~ 2 0.5`);

                    // 6. テンポと音程が超高速で跳ね上がるレベルアップ音15連打
                    for (let i = 0; i < 15; i++) {
                        system.runTimeout(() => {
                            player.runCommand(`execute at @s run playsound random.levelup @a ~ ~ ~ 1.5 ${0.5 + (i * 0.1)}`);
                        }, i * 2);
                    }

                    // 7. 大量の星とハートが溢れ出るパーティクル演出
                    for (let i = 0; i < 5; i++) {
                        system.runTimeout(() => {
                            player.runCommand(`execute at @s run particle minecraft:totem_particle ~ ~1 ~`);
                            player.runCommand(`execute at @s run particle minecraft:heart_particle ~ ~2 ~`);
                        }, i * 10);
                    }
                } 
                // サメ以外の通常の当たり（シャケ・フグ・クラゲ）のときのシンプルな演出
                else {
                    player.sendMessage(`§6§l【ヒット！】 [魚 ${machineIndex + 1}号台] で §e${r1}§f を釣り上げました！`);
                    player.sendMessage(`§d当選倍率: §l${multiplier}倍 §r§d/ 払い戻し賞金: §e${winAmount}円§d！！`);
                    player.runCommand("playsound random.levelup @s");
                }

                player.sendMessage(`§7魚 ${machineIndex + 1}号台は大物が釣れたため、通常の潜水モードに戻ります。`);
                currentData.mode = "潜水モード";
                currentData.stock = 0;
                currentData.depth = 0;
            } 
            else {
                player.sendMessage("§c残念！何もヒットしなかった...");
                player.runCommand("playsound random.break @s");

                if (currentData.stock < 100) {
                    player.sendMessage(`§7魚 ${machineIndex + 1}号台はストックが尽きたため、通常の潜水モードに戻ります。`);
                    currentData.mode = "潜水モード";
                    currentData.stock = 0;
                    currentData.depth = 0;
                }
            }
        }
    }
            // ★追加：転生スロット台（tensei）の停止結果・ボーナス昇格・最終払い戻し判定処理
    if (slotName === "tensei") {
        const config = SLOT_CONFIG["tensei"];
        const currentData = getTenseiSlotState(machineIndex);

        // 見た目のリールが綺麗に3つ一直線に揃っているかをチェック
        const isLinedUp = (r1 === r2 && r2 === r3);

        // 【通常モード（死亡理由ステージ）の停止判定】
        if (currentData.step === 1) {
            if (isLinedUp) {
                // 絵柄が3つ揃った！ボーナス（転生先ステージ）へ昇格！
                const reason = r1;
                const matchedReason = config.phase1.weights.find(item => item.res === reason);
                const mMultiplier = matchedReason ? matchedReason.multiplier : 1;
                
                let reasonName = "謎の死";
                if (reason === "badbottle") reasonName = "不吉な瓶";
                else if (reason === "diamondsword") reasonName = "ダイヤ剣";
                else if (reason === "waterbucket") reasonName = "水バケツ";

                currentData.multiplier = mMultiplier;
                currentData.reasonText = reasonName;
                currentData.step = 2; // ★状態を「ボーナス中」へ昇格

                player.sendMessage(`§6§l✨ 大当たり確定演出！ ✨`);
                player.sendMessage(`§e死亡理由: §c${reasonName} §eが揃いました！【倍率: ${mMultiplier}倍】がロックされます。`);
                player.sendMessage(`§d台の状態が [転生先ステージ] に昇格！`);
                player.runCommand("playsound random.levelup @s");
            } else {
                // 揃わなかった（バラバラ）ので通常時のハズレ
                player.sendMessage("§c残念！前世の記憶が一致しなかった（ハズレ）");
                player.runCommand("playsound random.break @s");
            }
        } 
        // 【ボーナスモード（天国地獄ステージ）の停止判定】
        else if (currentData.step === 2) {
            if (isLinedUp) {
                // ついに天国か地獄が一直線に揃った！最終清算！
                const destiny = r1;
                const matchedDestiny = config.phase2.weights.find(item => item.res === destiny);
                const baseAmount = matchedDestiny ? matchedDestiny.baseAmount : 100;

                let destinyName = "地獄（マグマ）";
                if (destiny === "feather") destinyName = "天国（羽）";

                // 最終獲得金額の計算（キープされていた死亡理由倍率 × 揃った天国地獄ベース金）
                const finalWin = baseAmount * currentData.multiplier;

                player.sendMessage(`§d§l【審判完了】 ついに魂の行く末（3連揃い）が決定しました！`);
                player.sendMessage(`§e確定前世: §c${currentData.reasonText} (${currentData.multiplier}倍)`);
                player.sendMessage(`§e確定転生先: §d${destinyName} (ベース: ${baseAmount}円)`);
                player.sendMessage(`§6最終払い戻し金: §l§e${finalWin}円§r§6 を獲得しました！！`);
                
                if (destiny === "feather") {
                    player.runCommand("playsound random.levelup @s"); // 天国
                } else {
                    player.runCommand("playsound random.break @s"); // 地獄
                }

                addMoney(player, finalWin); // お金を払い戻し

                // すべてのボーナス状態をリセットして通常モードに戻す
                currentData.step = 1;
                currentData.reasonText = "未定";
                currentData.multiplier = 1;
            } else {
                // ボーナス中のハズレ（羽・羽・マグマなど、揃わなかった）
                player.sendMessage("§7転生先がまだ定まらない……！(揃わずハズレ)");
                player.runCommand("playsound random.click @s");
            }
        }

        updateSlotSigns(slotName, machineIndex);
        return;
    }

    

        // ============================================================
    // 既存の通常スロット（debug, PC）の判定ロジック
    // ============================================================
    const state = getSlotState(slotName, machineIndex);

    if (r1 === r2 && r2 === r3) {
        player.sendMessage(`§6おめでとうございます！【${r1}】が ${machineIndex + 1}号台 で揃いました！`);
        player.runCommand("playsound random.levelup @s ~ ~ ~ 1 1");

        let rewardMultiplier = 1;

        if (slotName === "debug") {
            if (state.isHoushutsu) {
                player.sendMessage("§c§l ストック放出中の大当たり！ 報酬が【5倍】になります！");
                rewardMultiplier = 5;
                state.stockCount = 0;
                state.isHoushutsu = false;
            } 
            else if (state.stage === 3) {
                player.sendMessage("§c§l ファイナルステージ制覇！ 報酬が【10倍】に跳ね上がります！");
                rewardMultiplier = 10;
                state.stage = 1;
            } else {
                state.stage++;
                if (state.stage > 3) state.stage = 3;
                player.sendMessage(`§aこの台の進行状況：ステージ 【${state.stage}】 へランクアップ！`);
            }

            if (r1 === "PC") {
                player.sendMessage("§d 台が確変突入！ これから5回、超当たりやすい『連荘モード』になります！");
                state.renchanCount = 5;
            }
        }

        if (slotName === "debug") {
            if (r1 === "PC") {
                const count = 4 * rewardMultiplier;
                player.sendMessage(`§eプレイコイン ${count} 枚をお渡しします`);
                player.runCommand(`give @s haruneko:play_coin ${count}`);
            } else if (r1 === "100yen") {
                const money = 100 * rewardMultiplier;
                player.sendMessage(`§e${money}円をお渡しします`);
                addMoney(player, money);
            }
        } 
        else if (slotName === "PC") {
            if (r1 === "PC") {
                player.sendMessage("§eプレイコイン 4 枚をお渡しします");
                player.runCommand("give @s haruneko:play_coin 4");
            } else if (r1 === "100yen") {
                player.sendMessage("§e100円をお渡しします");
                addMoney(player, 100);
            }
        }
    } else {
        player.sendMessage("§c残念！ハズレです。もう一度挑戦しよう");
        player.runCommand("playsound random.break @s ~ ~ ~ 1 1");
    }

    updateSlotSigns(slotName, machineIndex);
}

// 回転フラグの状態を取得する関数
function isSlotActive(slotName, machineIndex = 0) {
    const key = `${slotName}_${machineIndex}`;
    return !!slotActiveFlags[key];
}

// 回転フラグを切り替える関数
function setSlotActive(slotName, machineIndex, isActive) {
    const key = `${slotName}_${machineIndex}`;
    slotActiveFlags[key] = isActive;
}

// 指定されたスロット台（debug, PC）の現在のステータスを取得、未初期化なら初期値をセットする関数
// ★修正：slotNameに加えて「何号台か(machineIndex)」も個別に管理できるように拡張
function getSlotState(slotName, machineIndex = 0) {
    const key = `${slotName}_${machineIndex}`;
    if (!slotMachineStates[key]) {
        slotMachineStates[key] = {
            renchanCount: 0, // 残り連荘回数
            stage: 1,        // 現在の進行ステージ
            stockCount: 0,   // ハズレによって蓄積されたストック数
            isHoushutsu: false // ストック大放出モードの有効化フラグ
        };
    }
    return slotMachineStates[key];
}

// 横取り防止システム
function isOtherPlayerInterfering(player, slotName, machineIndex = 0) {
    const config = SLOT_CONFIG[slotName];
    if (!config || !config.buttons || !config.buttons[machineIndex]) return false;

    const buttonPos = config.buttons[machineIndex]; // SLOT_CONFIGから取得
    const overworld = world.getDimension("overworld");
    const benches = overworld.getEntities({
        type: "haruneko:bench",
        location: buttonPos,
        maxDistance: 3
    });

    for (const bench of benches) {
        const rideable = bench.getComponent("minecraft:rideable");
        if (rideable) {
            const riders = rideable.getRiders ? rideable.getRiders() : [];
            if (riders.length > 0 && riders[0].id !== player.id) {
                return true;
            }
        }
    }
    return false;
}