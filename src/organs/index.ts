import type { BuiltOrgan } from "./kit";
import { buildStomach } from "./stomach";
import type { OrganId as OrigOrganId } from "../orig/anatomy-data";

/** The nine organs of the original project plus the procedural stomach. */
export type OrganId = OrigOrganId | "stomach";

/** Only the stomach is built in code; every other organ is a GLB model. */
export const builders: Partial<Record<OrganId, () => BuiltOrgan>> = {
  stomach: buildStomach,
};

/** Library order: the original sequence, with the stomach slotted in beside the other digestive organs. */
export const organIds: OrganId[] = ["heart", "brain", "lungs", "liver", "kidneys", "eyeball", "intestine", "stomach", "pancreas", "skin"];
export type { BuiltOrgan } from "./kit";
