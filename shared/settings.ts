// Fixed plugin settings: where PR X-ray's own repo and bug-report form live.
export const REPO_URL = "https://github.com/AlsoKnownAs-Ax/bb-plugin-pr-xray";

// Must match the file name under .github/ISSUE_TEMPLATE/.
export const BUG_REPORT_TEMPLATE = "bug_report.yml";

// Used by bb's own settings (`bb plugin config`) and by the settings form.
export const SETTING_COPY = {
  githubToken: {
    label: "GitHub token",
    description:
      "Fine-grained token with Pull requests: read & write and Contents: read & write (GitHub needs it to resolve threads). Leave empty to use your gh login.",
  },
  notionProjectProperty: {
    label: "Notion parent project property",
    description: "Relation property on the ticket page that links to its parent project.",
  },
  ticketUrlPattern: {
    label: "Ticket URL pattern",
    description: "Regular expression that finds the ticket link in the PR description.",
  },
};
