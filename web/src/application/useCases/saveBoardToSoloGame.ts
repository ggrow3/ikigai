import { SoloGame } from '@/domain/reflection/soloGame';
import { ports } from '../ports';
import { useRoomStore } from '../stores/roomStore';
import { useSoloStore } from '../stores/soloStore';

/**
 * Adds the cards the player chose in the match to their solo game, as cards from a friend (IKI-23-R6). A quick
 * solo game is started if they have none. Gives back how many cards were added.
 */
export function saveBoardToSoloGame(): number {
  const board = useRoomStore().room?.myBoard ?? [];
  if (board.length === 0) return 0;
  const game = ports().soloGames.load() ?? SoloGame.start('quick', ports().random);
  const result = game.addFriendCards(board.map((card) => ({ text: card.text, circles: card.circles })));
  if (!result.ok) return 0;
  ports().soloGames.save(result.game);
  useSoloStore().replace(result.game);
  return board.length;
}
