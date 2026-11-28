import { Player, Vector3 } from "@minecraft/server";

// ========================================================
//  座標・ワールド関連
// ========================================================
export interface ChunkCoords {
    cx: number;
    cz: number;
}

export interface SpawnLocation {
    x: number;
    y: number;
    z: number;
}

export interface HomeSlotData {
    x: number;
    y: number;
    z: number;
    dim: string;
}

export interface HomeSlotInfo {
    status: "locked" | "set" | "unset";
    slotNumber: number;
    text: string;
    data?: HomeSlotData;
}

// ========================================================
//  アイテム・インベントリ関連
// ========================================================
export interface ItemRequirement {
    id: string;
    amount: number;
    name?: string;
}

// ========================================================
//  国家システム関連
// ========================================================
export interface Nation {
    owner: string;
    members: string[];
    level: number;
    exp: number;
    bank: number;
    centerChunk: ChunkCoords | null;
    spawnLocation: SpawnLocation | null;
    centerChunkLocked: boolean;
    allowVisitors: boolean;
    isPublic: boolean;
    atWarWith: string | null;
}

export type NationData = Record<string, Nation>;

export interface LevelUpRequirement {
    id: string;
    amount: number;
    name: string;
}

// ========================================================
//  職業システム
// ========================================================
export type JobType = "job_miner" | "job_hunter" | "job_farmer" | "job_crafter";

export interface JobDefinition {
    tag: JobType;
    name: string;
    color: string;
    description: string;
}

// ========================================================
//  経済・ショップ・取引所関連
// ========================================================
export interface ShopItem {
    id: string;
    name: string;
    buyPrice: number;
    sellPrice: number;
    volume?: number;
    basePrice?: number;
    maxVolume?: number;
    minPrice?: number;
    maxPrice?: number;
}

// ========================================================
//  クエスト（おつかい・掲示板）関連
// ========================================================
export interface PlayerQuest {
    id: string;
    creator: string;
    targetId: string;
    targetAmount: number;
    targetText: string;
    rewardId: string;
    rewardAmount: number;
    rewardText: string;
    createdAt?: number;
}

export interface BoardQuest {
    id: string;
    title: string;
    targetId: string;
    targetAmount: number;
    reward: number;
    desc?: string;
}

// ========================================================
//  マイカラン（通販・マーケット）関連
// ========================================================
export interface MarketItem {
    id: string;
    seller: string;
    itemTypeId: string;
    amount: number;
    price: number;
    customName?: string;
    createdAt?: number;
}
