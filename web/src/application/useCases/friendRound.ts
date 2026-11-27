// The steps of a friend round (IKI-7). Each one asks the game for the change, and saves the game if it agrees.
import type { RuleViolation } from '@/domain/reflection/soloGame';
import type { Circle } from '@/domain/shared/circle';
import { ports } from '../ports';
import { changeSoloGame } from './changeSoloGame';

type Outcome = RuleViolation | null;

/** Picks the questions and asks for the device to be handed to a friend (IKI-7-R1). */
export const startFriendRound = (): Outcome => changeSoloGame((game) => game.startFriendRound(ports().random));
export const cancelFriendRound = (): Outcome => changeSoloGame((game) => game.cancelFriendRound());
export const beginFriendAnswers = (): Outcome => changeSoloGame((game) => game.beginFriendAnswers());
/** Holds the friend's answer as a pending card (IKI-7-R3). */
export const addFriendAnswer = (text: string): Outcome => changeSoloGame((game) => game.addFriendAnswer(text));
export const skipFriendQuestion = (): Outcome => changeSoloGame((game) => game.skipFriendQuestion());
export const endFriendTurn = (): Outcome => changeSoloGame((game) => game.endFriendTurn());
export const beginReview = (): Outcome => changeSoloGame((game) => game.beginReview());
/** Keeps the friend's card in the circles the player chose (IKI-7-R8). */
export const keepReviewedCard = (circles: readonly Circle[]): Outcome => changeSoloGame((game) => game.keepReviewed(circles));
export const discardReviewedCard = (): Outcome => changeSoloGame((game) => game.discardReviewed());
