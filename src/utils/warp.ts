import { world, system, Player, Block } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { HomeSlotData, HomeSlotInfo } from "../types.js";
import { getMoney, addMoney } from "./core.js";

const UNLOCK_PRICE = 20000;
export const WAIT_TIME = 5; // 5秒
export const CAM_TAG = "in_cinematic_cam";

export function getPlayerPosKey(player: Player): string {
    const loc = player.location;
    return `${Math.floor(loc.x)},${Math.floor(loc.y)},${Math.floor(loc.z)}`;
}

export function startCinematicCamera(player: Player): void {
    player.addTag(CAM_TAG);
    player.runCommand(`titleraw @s actionbar {"rawtext":[{"text":"§e[スニーク操作(しゃがみ)] で演出を終了§r"}]}`);
    player.runCommand(`camera @s set minecraft:free ease 1.5 in_out_quad pos ~ ~50 ~ rot 90 0`);
}

const activeWarps = new Map<string, number>();

export function startWarpCountdown(player: Player, duration: number, callback: () => void): void {
    const playerId = player.id;

    if (activeWarps.has(playerId)) {
        player.sendMessage(`§cエラー: すでにワープ待機中です！`);
        return;
    }

    let timeLeft = duration + 1;
    const startPosKey = getPlayerPosKey(player);

    const runId = system.runInterval(() => {
        if (!player || !player.isValid) {
            system.clearRun(runId);
            activeWarps.delete(playerId);
            return;
        }

        const currentPosKey = getPlayerPosKey(player);
        if (startPosKey !== currentPosKey && !player.hasTag("warparea")) {
            system.clearRun(runId);
            activeWarps.delete(playerId);
            try {
                player.runCommand(`title @s actionbar §c§l移動したためワープをキャンセルしました`);
                player.runCommand(`playsound note.bass @s ~ ~ ~ 1 0.5`);
            } catch {}
            return;
        }

        timeLeft--;

        if (timeLeft === duration || timeLeft > 0) {
            try {
                player.runCommand(`title @s actionbar §eワープまであと §c${timeLeft} §e秒... 移動しないでください`);
                player.runCommand(`playsound random.orb @s ~ ~ ~ 1 1.5`);
                const dimension = player.dimension;
                const loc = player.location;
                const radius = 1;
                const segments = 16; // パーティクル負荷軽減のため適度な分割
                const y = loc.y + 1;

                for (let i = 0; i < segments; i++) {
                    const angle = (2 * Math.PI / segments) * i;
                    const x = loc.x + radius * Math.sin(angle);
                    const z = loc.z + radius * Math.cos(angle);
                    dimension.spawnParticle("minecraft:white_smoke_particle", { x, y, z });
                }
            } catch {}
        } else {
            system.clearRun(runId);
            activeWarps.delete(playerId);

            callback();

            try {
                player.runCommand(`title @s actionbar §aワープ完了！`);
                player.runCommand(`playsound random.levelup @s ~ ~ ~ 1 1.5`);
                player.runCommand(`playsound mob.endermen.portal @s ~ ~ ~ 1 1`);
            } catch {}
        }
    }, 20);

    activeWarps.set(playerId, runId);
}

export function openwarpmenu(player: Player): void {
    const form = new ActionFormData();
    form.title("ワープメニュー");
    form.button("ハブにワープ");
    form.button("ランダムテレポート！");
    form.button("テレポートセット");

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        switch (response.selection) {
            case 0: player.runCommand(`hub`); break;
            case 1: player.runCommand(`shigen`); break;
            case 2: opensetwarpmenu(player); break;
        }
    }).catch(err => player.sendMessage("エラーが発生しました: " + (err instanceof Error ? err.message : String(err))));
}

export function opensetwarpmenu(player: Player, waitTime: number = WAIT_TIME): void {
    const slotsData: HomeSlotInfo[] = [];

    for (let slot = 1; slot <= 5; slot++) {
        const homeKey = `home_slot_${slot}`;
        const lockKey = `home_lock_${slot}`;

        const rawHomeData = player.getDynamicProperty(homeKey);
        const isUnlocked = (slot <= 3) || (player.getDynamicProperty(lockKey) === true);

        if (!isUnlocked) {
            slotsData.push({
                status: "locked",
                slotNumber: slot,
                text: `§6 スロット ${slot} を解放する\n(必要: ${UNLOCK_PRICE}円)`
            });
            continue;
        }

        if (typeof rawHomeData === "string") {
            try {
                const homeData = JSON.parse(rawHomeData) as HomeSlotData;
                const dimName = homeData.dim.replace("minecraft:", "");
                slotsData.push({
                    status: "set",
                    slotNumber: slot,
                    data: homeData,
                    text: `§eスロット ${slot} を管理する\n(X:${homeData.x} Y:${homeData.y} Z:${homeData.z} / ${dimName})`
                });
            } catch {
                slotsData.push({ status: "unset", slotNumber: slot, text: `§a今の座標をスロット ${slot} にセットする\n(データ破損リセット)` });
            }
        } else {
            slotsData.push({ status: "unset", slotNumber: slot, text: `§a今の座標をスロット ${slot} にセットする\n(未設定)` });
        }
    }

    system.run(() => {
        const form = new ActionFormData();
        form.title("セットワープ");

        for (const slotInfo of slotsData) {
            form.button(slotInfo.text);
        }

        form.show(player).then((response) => {
            if (response.canceled || response.selection === undefined) return;

            const targetSlot = slotsData[response.selection];
            if (!targetSlot) return;

            if (targetSlot.status === "locked") {
                executeSlotUnlock(player, targetSlot, waitTime);
            } else if (targetSlot.status === "set") {
                openSlotManageSubMenu(player, targetSlot, waitTime);
            } else if (targetSlot.status === "unset") {
                executeSlotSave(player, targetSlot, waitTime);
            }
        }).catch(err => player.sendMessage("エラーが発生しました: " + (err instanceof Error ? err.message : String(err))));
    });
}

function executeSlotUnlock(player: Player, slotInfo: HomeSlotInfo, waitTime: number): void {
    system.run(() => {
        const slot = slotInfo.slotNumber;
        const currentMoney = getMoney(player);

        if (currentMoney < UNLOCK_PRICE) {
            player.sendMessage(`§c[Home] お金が足りません！スロット${slot}の解放には ${UNLOCK_PRICE}円 必要です。(現在: ${currentMoney}円)`);
            return;
        }

        addMoney(player, -UNLOCK_PRICE);
        player.setDynamicProperty(`home_lock_${slot}`, true);
        player.sendMessage(`§6[Home] スロット [${slot}] を解放しました！今後はいつでも自由に使用できます。`);

        system.run(() => {
            opensetwarpmenu(player, waitTime);
        });
    });
}

function openSlotManageSubMenu(player: Player, slotInfo: HomeSlotInfo, waitTime: number): void {
    system.run(() => {
        const subForm = new ActionFormData();
        subForm.title(`スロット ${slotInfo.slotNumber} の操作`);
        subForm.button(" テレポートする");
        subForm.button("§c このセットを削除する");
        subForm.button("↩ 戻る");

        subForm.show(player).then((subResponse) => {
            if (subResponse.canceled || subResponse.selection === 2 || subResponse.selection === undefined) {
                opensetwarpmenu(player, waitTime);
                return;
            }

            if (subResponse.selection === 0 && slotInfo.data) {
                system.run(() => {
                    try {
                        startWarpCountdown(player, waitTime, () => {
                            if (!slotInfo.data) return;
                            player.teleport(
                                { x: slotInfo.data.x, y: slotInfo.data.y, z: slotInfo.data.z },
                                { dimension: world.getDimension(slotInfo.data.dim) }
                            );
                            player.sendMessage(`§e[Home] ホーム [${slotInfo.slotNumber}] へテレポートしました！`);
                        });
                    } catch (error: any) {
                        player.sendMessage(`§c[Home] テレポートに失敗しました。理由: ${error?.message || error}`);
                    }
                });
            } else if (subResponse.selection === 1) {
                system.run(() => {
                    player.setDynamicProperty(`home_slot_${slotInfo.slotNumber}`, undefined);
                    player.sendMessage(`§c[Home] ホーム [${slotInfo.slotNumber}] の設定を削除しました。`);

                    system.run(() => {
                        opensetwarpmenu(player, waitTime);
                    });
                });
            }
        }).catch(err => player.sendMessage("エラーが発生しました: " + (err instanceof Error ? err.message : String(err))));
    });
}

function executeSlotSave(player: Player, slotInfo: HomeSlotInfo, waitTime: number): void {
    system.run(() => {
        const location = player.location;
        const dimension = player.dimension.id;
        const newHomeData: HomeSlotData = {
            x: Math.floor(location.x),
            y: Math.floor(location.y),
            z: Math.floor(location.z),
            dim: dimension
        };

        player.setDynamicProperty(`home_slot_${slotInfo.slotNumber}`, JSON.stringify(newHomeData));
        player.sendMessage(`§a[Home] 現在の座標をホーム [${slotInfo.slotNumber}] に設定しました！`);

        system.run(() => {
            opensetwarpmenu(player, waitTime);
        });
    });
}

export async function teleportRandomly(player: Player): Promise<void> {
    const MIN_XZ = -100000;
    const MAX_XZ = 100000;
    const MAX_TRIES = 15;
    const LOAD_TIMEOUT = 200;
    const BAD_BLOCKS = ["cactus", "magma", "fire", "campfire", "powder_snow", "sweet_berry_bush", "air"];

    const sleep = (ticks: number) =>
        new Promise<void>((resolve) => system.runTimeout(() => resolve(), ticks));

    const dimension = player.dimension;
    player.sendMessage("§e[RTP] 安全な場所を探しています... これには少し時間がかかります");

    let found: { x: number; y: number; z: number; areaName: string } | undefined = undefined;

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

            let info: any = undefined;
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
                            above1Ok: above1?.isAir,
                            above2Ok: above2?.isAir,
                            nearLiquid: around.some(
                                (b) => !b || b.isLiquid || b.typeId.includes("water")
                            ),
                        };
                        break;
                    }
                } catch {}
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
        teleportRandomly(player);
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
