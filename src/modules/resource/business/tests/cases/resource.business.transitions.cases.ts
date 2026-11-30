import { ResourceStatus } from '../../../models/enums/resource-status.enum';

const { Draft, Active, Suspended, Closed } = ResourceStatus;

export type TransitionCase = [from: ResourceStatus, to: ResourceStatus];

/** B8 */
export const VALID_TRANSITIONS: TransitionCase[] = [
  [Draft, Active],
  [Draft, Closed],
  [Active, Suspended],
  [Active, Closed],
  [Suspended, Active],
  [Suspended, Closed],
];

/** B9 */
export const INVALID_TRANSITIONS: TransitionCase[] = [
  [Draft, Suspended],
  [Active, Draft],
  [Suspended, Draft],
  [Closed, Draft],
  [Closed, Active],
  [Closed, Suspended],
];

/** B10: toda auto-transición pasa, CLOSED -> CLOSED incluida. */
export const SELF_TRANSITIONS: TransitionCase[] = [
  [Draft, Draft],
  [Active, Active],
  [Suspended, Suspended],
  [Closed, Closed],
];
