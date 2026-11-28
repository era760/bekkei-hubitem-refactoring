import { Player, RawMessage } from "@minecraft/server";
import { ActionFormResponse } from "@minecraft/server-ui";

declare class ChestFormData {
	constructor(size?: 'small' | 'single' | 'large' | 'double' | '5' | '9' | '18' | '27' | '36' | '45' | '54');
	public slotCount: number;
	title(text: string | RawMessage): ChestFormData;
	button(slot: number, itemName?: string | RawMessage, itemDesc?: (string | RawMessage)[], texture?: string, stackAmount?: number, durability?: number, enchanted?: boolean): ChestFormData;
	pattern(pattern: string[], key: { [key: string]: { itemName?: string | RawMessage, itemDesc?: (string | RawMessage)[], stackSize?: number, enchanted?: boolean, durability?: number, texture: string } }): ChestFormData;
	show(player: Player): Promise<ActionFormResponse>;
}
declare class FurnaceFormData {
	constructor(isLit?: boolean);
	public slotCount: number;
	title(text: string | RawMessage): FurnaceFormData;
	button(slot: number, itemName?: string | RawMessage, itemDesc?: (string | RawMessage)[], texture?: string, stackAmount?: number, durability?: number, enchanted?: boolean): FurnaceFormData;
	show(player: Player): Promise<ActionFormResponse>;
}
export { ChestFormData, FurnaceFormData };
