// カスタムコマンド登録 (bank)
server.system.beforeEvents.startup.subscribe(ev => {
    ev.customCommandRegistry.registerCommand({
        name: "haruneko:blackjack",
        description: "ブラックジャックを始めます - §b構文/blackjack <かけ額>",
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
            blackjackMainMenu(player, validCost);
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
 */
export function blackjackMainMenu(player, cost = 10) {
    let session = blackjackSessions.get(player.name);

    // 新規ゲーム開始時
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

    const form = new ChestFormData('large'); // 6行の大型チェストUI
    form.title(`§lBlackJack (${session.cost}G卓)`);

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
        ['§r§7勝負の相手'],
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
        ['§r§721に近い方が勝ち！'],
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
        
        const canDouble = (session.playerCards.length === 2 && getMoney(player) >= session.cost);
        form.button(
            51, 
            canDouble ? '§l§6★ ダブルダウン' : '§8× ダブルダウン不可',
            canDouble ? [`§r§e追加で ${session.cost}G を賭け`, '§r§7カードを1枚だけ引いて勝負！'] : ['§r§c所持金不足 または 2枚目以外'],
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
        form.button(
            40,
            `§l§f結果: ${session.resultText}`,
            [`§r§e獲得賞金: ${session.reward || 0}G`],
            session.reward > 0 ? 'minecraft:gold_ingot' : 'minecraft:barrier',
            session.reward > 0 ? 1 : Math.max(1, Math.min(64, playerTotal))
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
        // フォームが×ボタン等で閉じられた場合（途中終了・中断）
        if (response.canceled) {
            if (session.phase === 'result') {
                // 結果画面で×を押した場合：報酬があれば自動付与して終了メッセージ
                if (session.reward > 0) {
                    addMoney(player, session.reward);
                }
                const profit = session.reward - session.cost;
                const profitText = profit >= 0 ? `§a+${profit}G` : `§c${profit}G`;
                player.sendMessage(`§7[ブラックジャック] ゲームを終了しました。\n§f勝敗: ${session.resultText} §7/ 損益: ${profitText} (残高: ${getMoney(player)}G)`);
            } else {
                // プレイ中やディーラーターン途中で×を押した場合（中断）
                player.sendMessage(`§e[ブラックジャック] ゲームを中断しました。（賭け金 ${session.cost}G は没収されます）`);
            }
            blackjackSessions.delete(player.name);
            return;
        }

        const sel = response.selection;

        if (session.phase === 'playing') {
            if (sel === 47) { // ヒット
                player.playSound("item.book.page_turn");
                session.playerCards.push(session.deck.pop());
                
                const currentTotal = calculateHandTotal(session.playerCards);
                if (currentTotal > 21) {
                    session.phase = 'result';
                    session.reward = 0;
                    session.resultText = '§cバースト！(負け)';
                    player.playSound("note.bass", { pitch: 0.5 });
                }
                system.run(() => blackjackMainMenu(player, session.cost));
                return;
            } 
            else if (sel === 49) { // スタンド
                player.playSound("random.levelup");
                session.phase = 'dealer_turn';

                let dealerTotal = calculateHandTotal(session.dealerCards);
                if (dealerTotal >= 17) {
                    resolveDealerTurnResult(player, session);
                }

                system.run(() => blackjackMainMenu(player, session.cost));
                return;
            } 
            else if (sel === 51) { // ダブルダウン
                const currentMoney = getMoney(player);
                if (session.playerCards.length === 2 && currentMoney >= session.cost) {
                    addMoney(player, -session.cost);
                    session.cost *= 2; 
                    player.playSound("random.totem");

                    session.playerCards.push(session.deck.pop());
                    const currentTotal = calculateHandTotal(session.playerCards);

                    if (currentTotal > 21) {
                        session.phase = 'result';
                        session.reward = 0;
                        session.resultText = '§cバースト！(負け)';
                    } else {
                        session.phase = 'dealer_turn';
                        let dealerTotal = calculateHandTotal(session.dealerCards);
                        if (dealerTotal >= 17) {
                            resolveDealerTurnResult(player, session);
                        }
                    }
                }
                system.run(() => blackjackMainMenu(player, session.cost));
                return;
            }
        }
        else if (session.phase === 'dealer_turn') {
            if (sel === 49) { // ディーラーに1枚引かせる
                let dealerTotal = calculateHandTotal(session.dealerCards);

                if (dealerTotal < 17) {
                    player.playSound("item.book.page_turn");
                    session.dealerCards.push(session.deck.pop());
                    dealerTotal = calculateHandTotal(session.dealerCards);
                }

                if (dealerTotal >= 17) {
                    resolveDealerTurnResult(player, session);
                }

                system.run(() => blackjackMainMenu(player, session.cost));
                return;
            }
        }
        else if (session.phase === 'result') {
            if (sel === 49) { // 再度挑戦する
                const originalCost = session.baseCost || cost;
                blackjackSessions.delete(player.name);
                system.run(() => blackjackMainMenu(player, originalCost));
                return;
            } 
            else if (sel === 53) { // 終了するボタン
                if (session.reward > 0) {
                    addMoney(player, session.reward);
                }
                // 損益の計算（獲得賞金 - 支払った総コスト）
                const profit = session.reward - session.cost;
                const profitText = profit >= 0 ? `§a+${profit}G` : `§c${profit}G`;
                player.sendMessage(`§7[ブラックジャック] ゲームを終了しました。\n§f勝敗: ${session.resultText} §7/ 損益: ${profitText} (残高: ${getMoney(player)}G)`);
                
                blackjackSessions.delete(player.name);
                return;
            }
        }

        system.run(() => blackjackMainMenu(player, session.cost));
    });
}

// ディーラーの最終勝敗判定
function resolveDealerTurnResult(player, session) {
    session.phase = 'result';
    let dealerTotal = calculateHandTotal(session.dealerCards);
    const playerTotal = calculateHandTotal(session.playerCards);

    if (playerTotal > 21) {
        session.reward = 0;
        session.resultText = '§cバースト (敗北)';
        player.playSound("note.bass", { pitch: 0.5 });
        return;
    }

    if (dealerTotal > 21) {
        session.reward = session.cost * 2;
        session.resultText = '§aディーラーバースト (勝利！)';
        player.playSound("random.toast");
        return;
    }

    if (playerTotal > dealerTotal) {
        session.reward = session.cost * 2;
        session.resultText = '§a勝利！';
        player.playSound("random.toast");
    } else if (playerTotal === dealerTotal) {
        session.reward = session.cost; 
        session.resultText = '§e引き分け (返還)';
        player.playSound("note.pling");
    } else {
        session.reward = 0;
        session.resultText = '§c負け...';
        player.playSound("note.bass");
    }
}