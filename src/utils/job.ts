import { Player, Container } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { ItemRequirement, JobType } from "../types.js";

export const DETAILED_JOB_COSTS: Record<string, ItemRequirement[]> = {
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

export function clearAllJobTags(player: Player): void {
    player.runCommand("effect @s clear");
    const allJobTags: JobType[] = ["job_miner", "job_hunter", "job_farmer", "job_crafter"];
    for (const tag of allJobTags) {
        if (player.hasTag(tag)) {
            player.removeTag(tag);
        }
    }
}

export function show_job_menu(player: Player): void {
    const form = new ActionFormData();
    form.title("§e§lギルド転職所");
    form.body("転向したい職業を選択してください。\n※別の職業に切り替えても、これまでの各職業レベル（XP）は内部に永久に保存されます！\n\n⚠️転職時には右記の『職人素材コスト』がインベントリから消費されます。");

    form.button("§6マイナー (採掘師) に転職\n§8【コスト】丸石×256 / 石炭×64");
    form.button("§cハンター (討伐職) に転職\n§8【コスト】腐った肉×128 / 骨×64");
    form.button("§aファーマー (農家) に転職\n§8【コスト】小麦×128 / サトウキビ×64");
    form.button("§bクラフター (匠職人) に転職\n§8【コスト】鉄インゴット×32 / オークの原木×64");

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;

        let selectedJobKey = "";
        let targetTag: JobType = "job_miner";
        let jobDisplayName = "";

        switch (response.selection) {
            case 0: selectedJobKey = "miner"; targetTag = "job_miner"; jobDisplayName = "§6マイナー(採掘師)"; break;
            case 1: selectedJobKey = "hunter"; targetTag = "job_hunter"; jobDisplayName = "§cハンター(討伐職)"; break;
            case 2: selectedJobKey = "farmer"; targetTag = "job_farmer"; jobDisplayName = "§aファーマー(農家)"; break;
            case 3: selectedJobKey = "crafter"; targetTag = "job_crafter"; jobDisplayName = "§bクラフター(匠の職人)"; break;
            default: return;
        }

        if (player.hasTag(targetTag)) {
            player.sendMessage(`§c[ギルド通知] あなたはすでに ${jobDisplayName} です。`);
            player.playSound("note.bass");
            return;
        }

        const requirements = DETAILED_JOB_COSTS[selectedJobKey] || [];

        const missingItems = getMissingItems(player, requirements);
        if (missingItems.length > 0) {
            player.sendMessage(`§c【転職失敗】素材コストが足りません！`);
            for (const m of missingItems) {
                player.sendMessage(`§c・${m.name} が §eあと ${m.amount}個 §c必要です。`);
            }
            player.playSound("note.bass");
            return;
        }

        if (!consumeItems(player, requirements)) {
            player.sendMessage(`§c【転職失敗】素材の消費処理に失敗しました。`);
            player.playSound("note.bass");
            return;
        }

        clearAllJobTags(player);
        player.addTag(targetTag);
        player.sendMessage(`§a【ギルド就職完了】今日からあなたの本職は ${jobDisplayName} です！誇りを持って励みましょう！`);
        player.playSound("random.levelup", { volume: 1.0, pitch: 1.2 });
    }).catch(err => console.warn(err));
}

function getMissingItems(player: Player, requirements: ItemRequirement[]): { name?: string; amount: number }[] {
    const container = (player.getComponent("minecraft:inventory") as any)?.container as Container | undefined;
    if (!container) return requirements.map(r => ({ name: r.name, amount: r.amount }));

    const missing: { name?: string; amount: number }[] = [];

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

function consumeItems(player: Player, requirements: ItemRequirement[]): boolean {
    const container = (player.getComponent("minecraft:inventory") as any)?.container as Container | undefined;
    if (!container) return false;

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

    for (const req of requirements) {
        let remainingToConsume = req.amount;
        for (let i = 0; i < container.size; i++) {
            if (remainingToConsume <= 0) break;
            const item = container.getItem(i);
            if (item && item.typeId === req.id) {
                if (item.amount <= remainingToConsume) {
                    remainingToConsume -= item.amount;
                    container.setItem(i, undefined);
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
