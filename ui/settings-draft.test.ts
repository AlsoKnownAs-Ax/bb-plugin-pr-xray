import { describe, expect, it } from "vitest";
import type { SavedSettings } from "../shared/contract";
import { changedSettings, patternError } from "./settings-draft";

const sonnet = { providerId: "claude-code", model: "sonnet", reasoningLevel: "medium" };
const saved: SavedSettings = {
  analysis: sonnet,
  tagging: null,
  skipTrustPrompts: true,
  notionProjectProperty: "Project",
  ticketUrlPattern: "https://.+",
  tokenSet: true,
};

describe("unsaved settings", () => {
  it("has nothing to save before an edit", () => {
    expect(changedSettings(saved, {})).toEqual({});
  });

  it("saves only what differs, including going back to bb's default and turning a setting off", () => {
    expect(changedSettings(saved, { analysis: null, skipTrustPrompts: false })).toEqual({ analysis: null, skipTrustPrompts: false });
  });

  it("has nothing to save once an edit is put back by hand", () => {
    expect(changedSettings(saved, { analysis: { reasoningLevel: "medium", model: "sonnet", providerId: "claude-code" }, tagging: null, skipTrustPrompts: true })).toEqual({});
  });

  it.each([{ providerId: "codex" }, { model: "opus" }, { reasoningLevel: "high" }, { serviceTier: "fast" }])("notices a model change in %o", (change) => {
    const analysis = { ...sonnet, ...change };
    expect(changedSettings(saved, { analysis })).toEqual({ analysis });
  });

  it("saves edited text fields, including one that was emptied", () => {
    const edits = { notionProjectProperty: "", ticketUrlPattern: saved.ticketUrlPattern };
    expect(changedSettings(saved, edits)).toEqual({ notionProjectProperty: "" });
  });

  it("saves a new token, or its removal", () => {
    expect(changedSettings(saved, { githubToken: "new" })).toEqual({ githubToken: "new" });
    expect(changedSettings(saved, { githubToken: null })).toEqual({ githubToken: null });
  });

  it("keeps the saved token when the box is only emptied, and has none to remove when none is set", () => {
    expect(changedSettings(saved, { githubToken: " " })).toEqual({});
    expect(changedSettings({ ...saved, tokenSet: false }, { githubToken: null })).toEqual({});
  });
});

describe("the ticket URL pattern", () => {
  it("is refused when it isn't a regular expression", () => {
    expect(patternError("https://(")).not.toBeNull();
    expect(patternError("https://(?:www\\.)?notion\\.so/.+")).toBeNull();
  });
});
