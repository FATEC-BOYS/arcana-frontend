/**
 * The version of the text in `terms-text.component.ts`, apart from the version of the site.
 * - The second number goes up when the words change and the rules do not: nobody is asked again.
 * - The first goes up when something changes for the person: everyone accepts again on the next visit.
 * The text of each version stays in the history of this file and of that one.
 */
export const TERMS = { version: "1.0", from: "2027-01-02" };

const major = (version: string) => Number(version.split(".")[0]);
/** What was accepted still stands while the first number is the same. */
export const stands = (accepted: string | null) => accepted !== null && major(accepted) >= major(TERMS.version);
