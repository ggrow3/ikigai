// What the screens need to know about introductions, so that they do not reach into the domain (IKI-30, IKI-57).
import { introductionAnswerMax, introductionQuestionCount } from '@/domain/match/contract';

/** The most characters an introduction answer may have (IKI-57-R6). */
export const introductionAnswerLimit = introductionAnswerMax;

/** How many introduction questions a room asks (IKI-57-R2). */
export const introductionQuestions = introductionQuestionCount;
