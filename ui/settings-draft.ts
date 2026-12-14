// The settings form's unsaved edits, compared with what is saved.
import type { SavedSettings, SettingsChanges } from "../shared/contract";
import type { ModelSelection } from "../shared/schema";

function sameModel(a: ModelSelection | null, b: ModelSelection | null): boolean {
  return (
    a?.providerId === b?.providerId &&
    a?.model === b?.model &&
    a?.reasoningLevel === b?.reasoningLevel &&
    a?.serviceTier === b?.serviceTier
  );
}

/** The edits that differ from what is saved. Empty means there is nothing to save. */
export function changedSettings(saved: SavedSettings, edits: SettingsChanges): SettingsChanges {
  const changes = { ...edits };

  if (changes.analysis === undefined || sameModel(changes.analysis, saved.analysis)) {
    delete changes.analysis;
  }

  if (changes.tagging === undefined || sameModel(changes.tagging, saved.tagging)) {
    delete changes.tagging;
  }

  if (changes.skipTrustPrompts === undefined || changes.skipTrustPrompts === saved.skipTrustPrompts) {
    delete changes.skipTrustPrompts;
  }

  if (changes.notionProjectProperty === undefined || changes.notionProjectProperty === saved.notionProjectProperty) {
    delete changes.notionProjectProperty;
  }

  if (changes.ticketUrlPattern === undefined || changes.ticketUrlPattern === saved.ticketUrlPattern) {
    delete changes.ticketUrlPattern;
  }

  // An emptied token box means "leave the saved token alone". Only Remove, which sends null, deletes it.
  const removesNothing = changes.githubToken === null && !saved.tokenSet;
  if (removesNothing || changes.githubToken?.trim() === "" || changes.githubToken === undefined) {
    delete changes.githubToken;
  }

  return changes;
}

/** Same flags as findTicketUrl, which quietly uses its default pattern when this one is invalid. */
export function patternError(pattern: string): string | null {
  try {
    new RegExp(pattern, "iu");
    return null;
  } catch {
    return "This isn't a valid regular expression.";
  }
}
