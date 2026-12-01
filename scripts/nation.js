import { world, system, Player, CommandPermissionLevel } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { getMoney, addMoney, consumeQuestItem } from "./utils.js";
const LEVEL_UP_REQUIREMENTS = [
    { id: "minecraft:iron_ingot", amount: 32, name: "鉄インゴット" },
    { id: "minecraft:gold_ingot", amount: 16, name: "金インゴット" },
    { id: "minecraft:diamond", amount: 8, name: "ダイヤモンド" },
    { id: "minecraft:emerald", amount: 4, name: "エメラルド" }
];
// ========================================================
//  データ永続化ヘルパー
// ========================================================
export function getNationData() {
    const json = world.getDynamicProperty("server_nations");
    if (typeof json === "string") {
        try {
            return JSON.parse(json);
        }
        catch {
            return {};
        }
    }
    return {};
}
export function saveNationData(nations) {
    world.setDynamicProperty("server_nations", JSON.stringify(nations));
}
export function getPlayerNation(playerName) {
    const nations = getNationData();
    for (const [nationName, data] of Object.entries(nations)) {
        if (data.owner === playerName || (data.members && data.members.includes(playerName))) {
            return nationName;
        }
    }
    return null;
}
export function getChunkCoords(x, z) {
    return {
        cx: Math.floor(x / 16),
        cz: Math.floor(z / 16)
    };
}
export function getNationAtLocation(x, z) {
    const nations = getNationData();
    const { cx, cz } = getChunkCoords(x, z);
    for (const [nationName, data] of Object.entries(nations)) {
        if (!data.centerChunk)
            continue;
        const radius = (data.level || 1) - 1;
        const minCx = data.centerChunk.cx - radius;
        const maxCx = data.centerChunk.cx + radius;
        const minCz = data.centerChunk.cz - radius;
        const maxCz = data.centerChunk.cz + radius;
        if (cx >= minCx && cx <= maxCx && cz >= minCz && cz <= maxCz) {
            return nationName;
        }
    }
    return null;
}
function checkTerritoryOverlapAndWar(myNationName, nations) {
    const myData = nations[myNationName];
    if (!myData || !myData.centerChunk)
        return;
    const myRadius = (myData.level || 1) - 1;
    const myMinX = myData.centerChunk.cx - myRadius;
    const myMaxX = myData.centerChunk.cx + myRadius;
    const myMinZ = myData.centerChunk.cz - myRadius;
    const myMaxZ = myData.centerChunk.cz + myRadius;
    for (const [otherName, otherData] of Object.entries(nations)) {
        if (otherName === myNationName || !otherData.centerChunk)
            continue;
        const otherRadius = (otherData.level || 1) - 1;
        const otherMinX = otherData.centerChunk.cx - otherRadius;
        const otherMaxX = otherData.centerChunk.cx + otherRadius;
        const otherMinZ = otherData.centerChunk.cz - otherRadius;
        const otherMaxZ = otherData.centerChunk.cz + otherRadius;
        const overlapX = myMinX <= otherMaxX && myMaxX >= otherMinX;
        const overlapZ = myMinZ <= otherMaxZ && myMaxZ >= otherMinZ;
        if (overlapX && overlapZ) {
            if (myData.atWarWith !== otherName) {
                myData.atWarWith = otherName;
                otherData.atWarWith = myNationName;
                saveNationData(nations);
                world.sendMessage(`§4§l[領土侵犯・強制開戦] 「${myNationName}」の領土が「${otherName}」の領土と重複したため、強制的に戦争が勃発しました！！`);
            }
        }
    }
}
// ========================================================
//  領土保護（ブロック破壊・設置の完全防止）
// ========================================================
function canModifyBlock(player, blockLocation, dimensionId) {
    if (dimensionId !== "minecraft:overworld")
        return true;
    const territoryNation = getNationAtLocation(blockLocation.x, blockLocation.z);
    if (!territoryNation)
        return true;
    const myNation = getPlayerNation(player.name);
    if (myNation === territoryNation)
        return true;
    const nations = getNationData();
    const tData = nations[territoryNation];
    if (tData && tData.atWarWith === myNation)
        return true;
    return false;
}
world.beforeEvents.playerBreakBlock.subscribe((ev) => {
    if (!canModifyBlock(ev.player, ev.block.location, ev.block.dimension.id)) {
        ev.cancel = true;
        ev.player.sendMessage("§c[領土保護] 他国の領土内のブロックは破壊できません！");
    }
});
world.beforeEvents.playerPlaceBlock.subscribe((ev) => {
    if (!canModifyBlock(ev.player, ev.block.location, ev.block.dimension.id)) {
        ev.cancel = true;
        ev.player.sendMessage("§c[領土保護] 他国の領土内にはブロックを設置できません！");
    }
});
// ========================================================
//  定期監視：立ち入り禁止弾き出し、パーティクル、1ヶ月(51840000tick)ごとの維持費徴収
// ========================================================
let upkeepTimer = 0;
system.runInterval(() => {
    try {
        const nations = getNationData();
        const overworld = world.getDimension("minecraft:overworld");
        // --- 1ヶ月に1回（51,840,000 tick）の維持費自動徴収 ---
        upkeepTimer++;
        if (upkeepTimer >= 51840000) {
            upkeepTimer = 0;
            for (const [nationName, data] of Object.entries(nations)) {
                const lv = data.level || 1;
                const size = lv * 2 - 1;
                // ★維持費を安めに設定 (1チャンクあたり $20)
                const upkeepCost = size * 20;
                if ((data.bank || 0) >= upkeepCost) {
                    data.bank -= upkeepCost;
                    world.sendMessage(`§e[国家維持費 (今月分)] 「${nationName}」は月次土地維持費として国庫から $${upkeepCost} を支払いました。`);
                }
                else {
                    delete nations[nationName];
                    world.sendMessage(`§c§l[国家破綻] 「${nationName}」は国庫の残高不足により月次維持費（$${upkeepCost}）が払えず、国家が崩壊しました！`);
                }
            }
            saveNationData(nations);
        }
        for (const player of world.getAllPlayers()) {
            if (!player.isValid)
                continue;
            const myNation = getPlayerNation(player.name);
            const prefix = myNation ? `[${myNation}] ` : "";
            const chatPrefix = myNation ? `§b[${myNation}] §r` : undefined;
            if (player.chatNamePrefix !== chatPrefix) {
                player.chatNamePrefix = chatPrefix;
            }
            if (myNation && !player.nameTag.startsWith(prefix)) {
                player.nameTag = `${prefix}${player.name}`;
            }
            else if (!myNation && player.nameTag.includes("]")) {
                player.nameTag = player.name;
            }
            if (player.dimension.id !== "minecraft:overworld")
                continue;
            const px = player.location.x;
            const py = player.location.y;
            const pz = player.location.z;
            const territoryNation = getNationAtLocation(px, pz);
            if (territoryNation && territoryNation !== myNation) {
                const tData = nations[territoryNation];
                if (tData && tData.allowVisitors === false && tData.atWarWith !== myNation) {
                    if (!tData.centerChunk)
                        continue;
                    player.sendMessage(`§c[領土警告] 「${territoryNation}」は他国者の立ち入りを禁止しています！`);
                    const radius = (tData.level || 1) - 1;
                    const minX = (tData.centerChunk.cx - radius) * 16 - 2;
                    const maxX = (tData.centerChunk.cx + radius + 1) * 16 + 2;
                    const minZ = (tData.centerChunk.cz - radius) * 16 - 2;
                    const maxZ = (tData.centerChunk.cz + radius + 1) * 16 + 2;
                    const dMinX = Math.abs(px - minX);
                    const dMaxX = Math.abs(px - maxX);
                    const dMinZ = Math.abs(pz - minZ);
                    const dMaxZ = Math.abs(pz - maxZ);
                    const minDist = Math.min(dMinX, dMaxX, dMinZ, dMaxZ);
                    let pushX = px;
                    let pushZ = pz;
                    if (minDist === dMinX)
                        pushX = minX;
                    else if (minDist === dMaxX)
                        pushX = maxX;
                    else if (minDist === dMinZ)
                        pushZ = minZ;
                    else
                        pushZ = maxZ;
                    player.teleport({ x: pushX, y: py, z: pushZ }, { dimension: overworld, rotation: player.getRotation() });
                }
            }
            // パーティクル描画
            for (const data of Object.values(nations)) {
                if (!data.centerChunk)
                    continue;
                const radius = (data.level || 1) - 1;
                const minX = (data.centerChunk.cx - radius) * 16;
                const maxX = (data.centerChunk.cx + radius + 1) * 16;
                const minZ = (data.centerChunk.cz - radius) * 16;
                const maxZ = (data.centerChunk.cz + radius + 1) * 16;
                if (px >= minX - 32 && px <= maxX + 32 && pz >= minZ - 32 && pz <= maxZ + 32) {
                    const baseY = Math.floor(py);
                    const yOffsets = [-4, 0, 4, 8, 12, 16];
                    for (let x = minX; x <= maxX; x += 3) {
                        if (Math.hypot(x - px, minZ - pz) < 32) {
                            for (const dy of yOffsets) {
                                try {
                                    overworld.spawnParticle("minecraft:endrod", { x, y: baseY + dy, z: minZ });
                                }
                                catch { }
                            }
                        }
                        if (Math.hypot(x - px, maxZ - pz) < 32) {
                            for (const dy of yOffsets) {
                                try {
                                    overworld.spawnParticle("minecraft:endrod", { x, y: baseY + dy, z: maxZ });
                                }
                                catch { }
                            }
                        }
                    }
                    for (let z = minZ; z <= maxZ; z += 3) {
                        if (Math.hypot(minX - px, z - pz) < 32) {
                            for (const dy of yOffsets) {
                                try {
                                    overworld.spawnParticle("minecraft:endrod", { x: minX, y: baseY + dy, z });
                                }
                                catch { }
                            }
                        }
                        if (Math.hypot(maxX - px, z - pz) < 32) {
                            for (const dy of yOffsets) {
                                try {
                                    overworld.spawnParticle("minecraft:endrod", { x: maxX, y: baseY + dy, z });
                                }
                                catch { }
                            }
                        }
                    }
                }
            }
        }
    }
    catch { }
}, 5);
export function handleTerritoryItemUse(player) {
    const myNation = getPlayerNation(player.name);
    if (!myNation) {
        player.sendMessage("§c[領土設定] 国に所属していないため、領土を設定できません。");
        return;
    }
    const nations = getNationData();
    const data = nations[myNation];
    if (!data)
        return;
    if (data.owner !== player.name) {
        player.sendMessage("§c[領土設定] 領土の基準チャンク設定は国王のみ行えます。");
        return;
    }
    if (data.centerChunkLocked) {
        player.sendMessage("§c[領土設定エラー] この国の領土拠点はすでに決定されており、変更できません！");
        return;
    }
    if (player.dimension.id !== "minecraft:overworld") {
        player.sendMessage("§c[領土設定] オーバーワールドでのみ領土を設定できます。");
        return;
    }
    const { cx, cz } = getChunkCoords(player.location.x, player.location.z);
    data.centerChunk = { cx, cz };
    data.spawnLocation = {
        x: Math.floor(player.location.x) + 0.5,
        y: Math.floor(player.location.y) + 1,
        z: Math.floor(player.location.z) + 0.5
    };
    data.centerChunkLocked = true;
    saveNationData(nations);
    const size = (data.level || 1) * 2 - 1;
    player.sendMessage(`§a[領土設定完了] 拠点チャンク（X:${cx}, Z:${cz}）に領土を確定しました！範囲: ${size}×${size}`);
    player.playSound("random.levelup");
    checkTerritoryOverlapAndWar(myNation, nations);
}
// ========================================================
//  UIメニュー群
// ========================================================
export function openNationMainMenu(player) {
    const form = new ActionFormData();
    form.title("§l§b国家・領土システム");
    const myNation = getPlayerNation(player.name);
    const nations = getNationData();
    if (!myNation || !nations[myNation]) {
        form.body("§7現在、どの国にも所属していません。\n§eまずは先にある運営国家などへの参加をおすすめします！");
        form.button("§a§l国に参加する (一覧)\n§8運営国家など公開中の国に参加します");
        form.button("§c§l国を建てる (建国)\n§8※費用: $1,000,000");
        form.button("§8戻る");
        form.show(player).then((res) => {
            if (res.canceled || res.selection === undefined)
                return;
            if (res.selection === 0)
                openJoinNationList(player);
            else if (res.selection === 1)
                openCreateNationForm(player);
        });
        return;
    }
    const data = nations[myNation];
    const isOwner = data.owner === player.name;
    const lv = data.level || 1;
    const size = lv * 2 - 1;
    const warText = data.atWarWith ? `§c${data.atWarWith} と交戦中！` : "§a平和";
    const chunkText = data.centerChunk ? `チャンク(${data.centerChunk.cx}, ${data.centerChunk.cz}) [${size}x${size}]` : "§c未設定";
    const visitorStatus = data.allowVisitors === true ? "§a許可中" : "§c禁止中";
    const bankMoney = data.bank || 0;
    form.body(`§e所属国家: §f${myNation} ${isOwner ? "§6[国王]" : "§7[国民]"}\n` +
        `§e国レベル: §bLv.${lv} §7(領土範囲: ${chunkText})\n` +
        `§e国庫残高: §a$${bankMoney}\n` +
        `§e他国者の立ち入り: ${visitorStatus}\n` +
        `§e外交状態: ${warText}`);
    form.button("§d§l国の拠点へテレポート (TP)\n§8拠点の上に移動します");
    form.button("§b§l国家情報・国民一覧\n§8メンバーや領土座標を確認します");
    form.button("§a§l国レベル貢献 (アイテム納品)\n§8素材を納品して領土範囲を拡大します");
    form.button("§6§l国庫 (銀行) メニュー\n§8お金を預けたり引き出したりします");
    if (isOwner) {
        form.button("§e§l国王メニュー (設定・給料・宣戦布告)\n§8立ち入り制限・給料支給・戦争管理を行います");
    }
    form.button("§4§l国を脱退する\n§8国から抜けます");
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const sel = res.selection;
        if (sel === 0)
            teleportToNationSpawn(player, myNation);
        else if (sel === 1)
            openNationInfoModal(player, myNation);
        else if (sel === 2)
            openContributeMenu(player, myNation);
        else if (sel === 3)
            openNationBankMenu(player, myNation);
        else if (isOwner && sel === 4)
            openAdminSettingsMenu(player, myNation);
        else {
            const leaveIndex = isOwner ? 5 : 4;
            if (sel === leaveIndex)
                leaveOrDeleteNation(player, myNation);
        }
    });
}
// ========================================================
//  国庫（銀行）関連の処理
// ========================================================
function openNationBankMenu(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d)
        return;
    const bankMoney = d.bank || 0;
    const form = new ActionFormData();
    form.title("§l§6国庫 (国家銀行)");
    form.body(`現在の国庫残高: §a$${bankMoney}\n\n個人のお金を国庫に寄付したり、国王であれば引き出すことができます。`);
    form.button("§a§l国庫にお金を預ける (寄付)");
    if (d.owner === player.name) {
        form.button("§c§l国庫からお金を引き出す (国王専用)");
    }
    form.button("戻る");
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const sel = res.selection;
        if (sel === 0) {
            openDepositModal(player, nationName);
        }
        else if (d.owner === player.name && sel === 1) {
            openWithdrawModal(player, nationName);
        }
        else {
            openNationMainMenu(player);
        }
    });
}
function openDepositModal(player, nationName) {
    const form = new ModalFormData();
    form.title("国庫へ預金");
    form.textField("預ける金額を入力してください", "例: 1000");
    form.show(player).then((res) => {
        if (res.canceled || !res.formValues)
            return;
        const rawValue = String(res.formValues[0] ?? "");
        const amount = parseInt(rawValue, 10);
        if (isNaN(amount) || amount <= 0) {
            player.sendMessage("§c有効な金額を入力してください。");
            return;
        }
        const currentMoney = getMoney(player);
        if (currentMoney < amount) {
            player.sendMessage("§cお金が足りません！");
            return;
        }
        addMoney(player, -amount);
        const nations = getNationData();
        if (nations[nationName]) {
            nations[nationName].bank = (nations[nationName].bank || 0) + amount;
            saveNationData(nations);
        }
        player.sendMessage(`§a[国庫] 国庫に $${amount} を寄付しました！`);
        player.playSound("random.orb");
    });
}
function openWithdrawModal(player, nationName) {
    const form = new ModalFormData();
    form.title("国庫から引き出し");
    form.textField("引き出す金額を入力してください", "例: 1000");
    form.show(player).then((res) => {
        if (res.canceled || !res.formValues)
            return;
        const rawValue = String(res.formValues[0] ?? "");
        const amount = parseInt(rawValue, 10);
        const nations = getNationData();
        const d = nations[nationName];
        if (!d)
            return;
        const bankMoney = d.bank || 0;
        if (isNaN(amount) || amount <= 0 || amount > bankMoney) {
            player.sendMessage("§c金額が不正か、国庫の残高を超えています。");
            return;
        }
        d.bank -= amount;
        saveNationData(nations);
        addMoney(player, amount);
        player.sendMessage(`§a[国庫] 国庫から $${amount} を引き出しました。`);
        player.playSound("random.level");
    });
}
// ========================================================
//  国王管理メニュー（設定・招待・キック・給料・戦争）
// ========================================================
function openAdminSettingsMenu(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d)
        return;
    const form = new ActionFormData();
    form.title("§l§6国王管理メニュー");
    form.body("国のルール設定や国民への給料、戦争管理を行います。");
    const visitorStatus = d.allowVisitors === true ? "§a許可中" : "§c禁止中";
    form.button(`§e他国プレイヤーの領土立ち入り\n§7現在: ${visitorStatus}`);
    form.button(`§e国の参加設定（公開/招待制）\n§7現在: ${d.isPublic !== false ? "§a誰でも参加可能" : "§c招待制のみ"}`);
    form.button("§aプレイヤーを国に招待する\n§8無所属のオンラインプレイヤーを勧誘します");
    form.button("§c国民をキック（追放）する\n§8現在のメンバーを国から追放します");
    form.button("§6§l国民全員に給料を支給する\n§8国庫から国民に一律のお給料を払います");
    form.button("§4§l宣戦布告・講和（戦争メニュー）\n§8他国との戦争や賠償金設定を行います");
    form.button("戻る");
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined || res.selection === 6) {
            openNationMainMenu(player);
            return;
        }
        if (res.selection === 0) {
            d.allowVisitors = !(d.allowVisitors === true);
            saveNationData(nations);
            player.sendMessage(`§e[国設定] 他国プレイヤーの立ち入りを「${d.allowVisitors ? "許可" : "禁止"}」に変更しました。`);
            openAdminSettingsMenu(player, nationName);
        }
        else if (res.selection === 1) {
            d.isPublic = !(d.isPublic !== false);
            saveNationData(nations);
            player.sendMessage(`§e[国設定] 国の参加設定を「${d.isPublic ? "公開" : "招待制"}」に変更しました。`);
            openAdminSettingsMenu(player, nationName);
        }
        else if (res.selection === 2) {
            openInvitePlayerMenu(player, nationName);
        }
        else if (res.selection === 3) {
            openKickMemberMenu(player, nationName);
        }
        else if (res.selection === 4) {
            openPaySalaryModal(player, nationName);
        }
        else if (res.selection === 5) {
            openWarMenu(player, nationName);
        }
    });
}
function openPaySalaryModal(player, nationName) {
    const form = new ModalFormData();
    form.title("国民への給料支給");
    form.textField("国民1人あたりに支給する金額を入力", "例: 500");
    form.show(player).then((res) => {
        if (res.canceled || !res.formValues)
            return;
        const rawValue = String(res.formValues[0] ?? "");
        const amount = parseInt(rawValue, 10);
        const nations = getNationData();
        const d = nations[nationName];
        if (!d)
            return;
        const members = d.members || [];
        const totalCost = amount * members.length;
        if (isNaN(amount) || amount <= 0) {
            player.sendMessage("§c有効な金額を入力してください。");
            return;
        }
        if ((d.bank || 0) < totalCost) {
            player.sendMessage(`§c[給料エラー] 国庫にお金が足りません！（必要総額: $${totalCost} / 国庫: $${d.bank || 0}）`);
            return;
        }
        d.bank -= totalCost;
        saveNationData(nations);
        for (const pName of members) {
            const targetPlayer = world.getAllPlayers().find(p => p.name === pName);
            if (targetPlayer) {
                addMoney(targetPlayer, amount);
                targetPlayer.sendMessage(`§a[給料] 国王から国家給料として $${amount} が支給されました！`);
            }
        }
        player.sendMessage(`§a[給料支給完了] 国民 ${members.length} 人に総額 $${totalCost} を支給しました！`);
        player.playSound("random.levelup");
    });
}
function openWarMenu(player, myNation) {
    const nations = getNationData();
    const d = nations[myNation];
    if (!d)
        return;
    const enemies = Object.keys(nations).filter(n => n !== myNation);
    const form = new ActionFormData();
    form.title("§l§c宣戦布告・外交");
    form.body(d.atWarWith ? `現在 §c${d.atWarWith}§7 と交戦中です。` : "宣戦布告する相手を選んでください。");
    for (const e of enemies) {
        form.button(`§l${e} §cに宣戦布告`);
    }
    if (d.atWarWith) {
        form.button("§a講和（戦争終結・賠償金精算）する");
    }
    form.button("戻る");
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const sel = res.selection;
        if (d.atWarWith && sel === enemies.length) {
            const oldEnemy = d.atWarWith;
            if (nations[oldEnemy] && (nations[oldEnemy].bank || 0) >= 1000) {
                nations[oldEnemy].bank -= 1000;
                d.bank = (d.bank || 0) + 1000;
                world.sendMessage(`§e[賠償金] 講和条約により、「${oldEnemy}」から「${myNation}」へ賠償金 $1000 が支払われました。`);
            }
            d.atWarWith = null;
            if (nations[oldEnemy])
                nations[oldEnemy].atWarWith = null;
            saveNationData(nations);
            world.sendMessage(`§e[講和] 「${myNation}」と「${oldEnemy}」の戦争が終結しました。`);
            return;
        }
        const target = enemies[sel];
        if (target) {
            d.atWarWith = target;
            nations[target].atWarWith = myNation;
            saveNationData(nations);
            world.sendMessage(`§4§l[宣戦布告] 「${myNation}」が「${target}」に宣戦布告しました！！`);
        }
    });
}
function openInvitePlayerMenu(player, nationName) {
    const unaffiliated = world.getAllPlayers().filter(p => !getPlayerNation(p.name));
    const form = new ActionFormData();
    form.title("プレイヤー招待");
    if (unaffiliated.length === 0) {
        form.body("§7現在、無所属のプレイヤーがいません。");
        form.button("戻る");
        form.show(player).then(() => openAdminSettingsMenu(player, nationName));
        return;
    }
    form.body("招待を送るプレイヤーを選択してください。");
    for (const p of unaffiliated) {
        form.button(`§l${p.name}`);
    }
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const target = unaffiliated[res.selection];
        if (!target || !target.isValid)
            return;
        const inviteForm = new ActionFormData()
            .title("国家からの招待")
            .body(`国家「§e${nationName}§f」の国王 ${player.name} から招待が届きました！\n参加しますか？`)
            .button("§a参加する")
            .button("§c断る");
        inviteForm.show(target).then((invRes) => {
            if (invRes.canceled || invRes.selection === 1) {
                player.sendMessage(`§c[招待] 招待が拒否されました。`);
                return;
            }
            if (getPlayerNation(target.name)) {
                target.sendMessage("§cすでに別の国に所属しています。");
                return;
            }
            const latestNations = getNationData();
            if (latestNations[nationName]) {
                latestNations[nationName].members.push(target.name);
                saveNationData(latestNations);
                target.sendMessage(`§a[国家] 「${nationName}」に参加しました！`);
                player.sendMessage(`§a[招待] ${target.name} が国に参加しました！`);
            }
        });
        player.sendMessage(`§e[招待] ${target.name} に招待状を送信しました。`);
    });
}
function openKickMemberMenu(player, nationName) {
    const nations = getNationData();
    const members = nations[nationName]?.members || [];
    const form = new ActionFormData();
    form.title("国民キック（追放）");
    if (members.length === 0) {
        form.body("§7現在、追放できる国民がいません。");
        form.button("戻る");
        form.show(player).then(() => openAdminSettingsMenu(player, nationName));
        return;
    }
    form.body("国民を選択して追放します。");
    for (const mName of members) {
        form.button(`§c${mName} を追放`);
    }
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const kickTarget = members[res.selection];
        if (!kickTarget)
            return;
        nations[nationName].members = members.filter(m => m !== kickTarget);
        saveNationData(nations);
        player.sendMessage(`§c[追放] ${kickTarget} を国から追放しました。`);
    });
}
function teleportToNationSpawn(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d || !d.centerChunk) {
        player.sendMessage("§c[TP失敗] まだ国の拠点が設定されていません。");
        player.playSound("note.bass");
        return;
    }
    const targetLoc = d.spawnLocation || {
        x: d.centerChunk.cx * 16 + 8,
        y: 70,
        z: d.centerChunk.cz * 16 + 8
    };
    try {
        player.teleport(targetLoc, { dimension: world.getDimension("overworld") });
        player.sendMessage(`§d[TP完了] 「${nationName}」の拠点へテレポートしました！`);
        player.playSound("mob.endermen.portal");
    }
    catch {
        player.sendMessage("§c[TPエラー] テレポートに失敗しました。");
    }
}
function openCreateNationForm(player) {
    const BUILD_COST = 1000000; // 建国費用: 100万円
    const currentMoney = getMoney(player);
    if (currentMoney < BUILD_COST) {
        player.sendMessage(`§c[建国失敗] お金が足りません！建国には $${BUILD_COST.toLocaleString()} が必要です。（現在: $${currentMoney.toLocaleString()}）`);
        player.playSound("note.bass");
        return;
    }
    const form = new ModalFormData();
    form.title("§l§c建国申請 (費用: $1,000,000)");
    form.textField("国名 (重複不可・記号不可)", "例: 新生帝国");
    form.show(player).then((res) => {
        if (res.canceled || !res.formValues)
            return;
        const rawValue = String(res.formValues[0] ?? "");
        const name = rawValue.trim();
        if (!name || name.includes("§") || name.includes("[") || name.includes("]")) {
            player.sendMessage("§c無効な国名です。");
            return;
        }
        const nations = getNationData();
        if (nations[name]) {
            player.sendMessage("§cその国名はすでに使われています。");
            return;
        }
        if (getMoney(player) < BUILD_COST) {
            player.sendMessage("§c[建国失敗] 所持金が不足しています。");
            return;
        }
        addMoney(player, -BUILD_COST);
        nations[name] = {
            owner: player.name,
            members: [],
            level: 1,
            exp: 0,
            bank: 0,
            centerChunk: null,
            spawnLocation: null,
            centerChunkLocked: false,
            allowVisitors: false,
            isPublic: true,
            atWarWith: null
        };
        saveNationData(nations);
        player.sendMessage(`§a[建国成功] $1,000,000を支払い、「${name}」を建国しました！\n§e※1ヶ月に1回（51,840,000 tick）、維持費が自動引落されます。`);
        player.playSound("random.levelup");
    });
}
function openJoinNationList(player) {
    const nations = getNationData();
    const publicNations = Object.keys(nations).filter(n => nations[n].isPublic !== false);
    const form = new ActionFormData();
    form.title("§l§e参加可能な国家一覧（運営国など）");
    if (publicNations.length === 0) {
        form.body("§7現在、参加できる国はありません。");
        form.button("戻る");
        form.show(player).then(() => openNationMainMenu(player));
        return;
    }
    form.body("参加したい国を選んでください。\n§e基本は既存の国への参加をおすすめします！");
    for (const name of publicNations) {
        const d = nations[name];
        form.button(`§l${name} §7(Lv.${d.level || 1})\n§8国王: ${d.owner}`);
    }
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined)
            return;
        const targetName = publicNations[res.selection];
        if (!targetName)
            return;
        nations[targetName].members.push(player.name);
        saveNationData(nations);
        player.sendMessage(`§a[国家] 「${targetName}」の国民になりました！`);
        player.playSound("random.levelup");
    });
}
function openNationInfoModal(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d)
        return;
    const lv = d.level || 1;
    const reqExp = lv * 100;
    const members = d.members.length > 0 ? d.members.join(", ") : "なし";
    const chunkInfo = d.centerChunk ? `チャンク X:${d.centerChunk.cx}, Z:${d.centerChunk.cz}` : "未設定";
    const visitorText = d.allowVisitors === true ? "§a許可" : "§c禁止";
    const bankMoney = d.bank || 0;
    const form = new ActionFormData();
    form.title(`国家情報: ${nationName}`);
    form.body(`§e国王: §f${d.owner}\n` +
        `§e国民: §f${members}\n` +
        `§e国レベル: §bLv.${lv} §7(貢献pt: ${d.exp || 0} / ${reqExp})\n` +
        `§e国庫残高: §a$${bankMoney}\n` +
        `§e領土拠点: §f${chunkInfo} ${d.centerChunkLocked ? "§a[変更不可]" : ""}\n` +
        `§e他国者の立ち入り: ${visitorText}\n` +
        `§e自由参加: ${d.isPublic !== false ? "§a公開" : "§c招待制"}`);
    form.button("戻る");
    form.show(player).then(() => openNationMainMenu(player));
}
function openContributeMenu(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d)
        return;
    const lv = d.level || 1;
    const reqExp = lv * 100;
    const form = new ActionFormData();
    form.title("§l§a国レベル貢献（物資納品）");
    form.body(`現在の国レベル: §bLv.${lv} §7(次のレベルまで: ${d.exp || 0} / ${reqExp} pt)\n素材を納品してレベルを上げると領土範囲が拡大します！`);
    for (const item of LEVEL_UP_REQUIREMENTS) {
        form.button(`§l${item.name} × ${item.amount}個を納品\n§2[国経験値 +50 pt]`);
    }
    form.button("戻る");
    form.show(player).then((res) => {
        if (res.canceled || res.selection === undefined || res.selection === LEVEL_UP_REQUIREMENTS.length) {
            openNationMainMenu(player);
            return;
        }
        const selectedItem = LEVEL_UP_REQUIREMENTS[res.selection];
        if (!selectedItem)
            return;
        if (consumeQuestItem(player, selectedItem.id, selectedItem.amount)) {
            d.exp = (d.exp || 0) + 50;
            player.sendMessage(`§a[貢献] ${selectedItem.name} × ${selectedItem.amount}個を納品しました！ (+50 pt)`);
            player.playSound("random.orb");
            if (d.exp >= reqExp) {
                d.exp -= reqExp;
                d.level = lv + 1;
                const newSize = d.level * 2 - 1;
                world.sendMessage(`§e§l[国家発展] 「${nationName}」が Lv.${d.level} にレベルアップ！領土が ${newSize}×${newSize} チャンクに拡大しました！`);
                saveNationData(nations);
                checkTerritoryOverlapAndWar(nationName, nations);
            }
            else {
                saveNationData(nations);
            }
        }
        else {
            player.sendMessage(`§c[納品失敗] ${selectedItem.name} が ${selectedItem.amount}個 足りません！`);
            player.playSound("note.bass");
        }
    });
}
function leaveOrDeleteNation(player, nationName) {
    const nations = getNationData();
    const d = nations[nationName];
    if (!d)
        return;
    if (d.owner === player.name) {
        delete nations[nationName];
        saveNationData(nations);
        world.sendMessage(`§c[解散] 国家「${nationName}」を解散しました。`);
    }
    else {
        d.members = d.members.filter(m => m !== player.name);
        saveNationData(nations);
        player.sendMessage(`§e[脱退] 国家「${nationName}」を脱退しました。`);
    }
}
// ========================================================
//  イベントリスナー
// ========================================================
world.afterEvents.itemUse.subscribe((evd) => {
    if (evd.itemStack.typeId === "bekkei:testone") {
        handleTerritoryItemUse(evd.source);
    }
});
world.beforeEvents.chatSend.subscribe((ev) => {
    const player = ev.sender;
    const message = ev.message.trim();
    // 1. もし「!status」と発言した場合は、チャットをキャンセルしてステータスを表示する
    if (message.toLowerCase() === "!status") {
        ev.cancel = true; // チャットとして全体に流さない
        // プレイヤー自身にだけメッセージを表示
        player.sendMessage("§e§l=== 📊 あなたの統計・ステータス一覧 📊 ===");
        const statList = [
            { id: "stat_stone_mined", name: "石を掘った数" },
            { id: "stat_logs_cut", name: "丸太を伐採した数" },
            { id: "stat_ores_mined", name: "鉱石を採掘した数" },
            { id: "stat_mobs_killed", name: "Mobを倒した数" },
            { id: "stat_player_kills", name: "PvPキル数" },
            { id: "stat_deaths", name: "死亡回数" },
            { id: "stat_food_eaten", name: "食べた食料の数" },
            { id: "stat_playtime", name: "プレイ時間 (秒)" }
        ];
        for (const stat of statList) {
            try {
                const objective = world.scoreboard.getObjective(stat.id);
                const score = objective ? (objective.getScore(player) ?? 0) : 0;
                player.sendMessage(`§7- ${stat.name}: §f${score}`);
            }
            catch {
                player.sendMessage(`§7- ${stat.name}: §f0`);
            }
        }
        player.sendMessage("§e§l=======================================");
        return; // 処理をここで終了
    }
    // 国家チャットも通常のチャットイベントとして送信し、外部連携で受信できるようにする。
});
// ========================================================
//  カスタムコマンド登録 (bekkei:country)
// ========================================================
// @ts-ignore customCommandRegistry はベータAPI等の環境依存があるため型チェックをバイパス
const startup = system.beforeEvents.startup;
if (startup && "subscribe" in startup) {
    // @ts-ignore
    startup.subscribe((ev) => {
        if (ev?.customCommandRegistry) {
            ev.customCommandRegistry.registerCommand({
                name: "bekkei:country",
                description: "国メニュー！ - §b構文/country",
                permissionLevel: CommandPermissionLevel.Any,
                mandatoryParameters: [],
                optionalParameters: [],
            }, (origin) => {
                const player = origin.sourceEntity;
                if (!player || !(player instanceof Player))
                    return;
                system.runTimeout(() => {
                    openNationMainMenu(player);
                }, 1);
            });
        }
    });
}
