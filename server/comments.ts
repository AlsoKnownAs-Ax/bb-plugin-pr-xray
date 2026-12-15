// Posting review comments to GitHub, and diagram pins.
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { DraftComment, PrRef } from "../shared/schema";
import { commentTargets, diagramTabs } from "../shared/diagram-tabs";
import { prRefKey } from "../shared/pr-ref";
import type { Github, RawReviewComment } from "./github";
import type { Store } from "./store";

export const COMMENTS_CHANGED = "comments-changed";
// Older versions wrote tags into the GitHub comment. Tags are gone, but those comments still carry this.
const MARKER = /\n*<!-- pr-xray: tag=[a-z-]+ -->\s*$/u;

export function stripMarker(body: string): string {
  return body.replace(MARKER, "");
}

export function createComments(deps: {
  bb: BbPluginApi;
  store: Store;
  github: Github;
}) {
  const { bb, store, github } = deps;

  function publish(ref: PrRef) {
    bb.realtime.publish(COMMENTS_CHANGED, { key: prRefKey(ref) });
  }

  function recordPosted(ref: PrRef, headSha: string, posted: RawReviewComment) {
    store.insertComment({
      source: "diff",
      ref,
      headSha,
      body: stripMarker(posted.body),
      githubCommentId: posted.id,
      githubUrl: posted.html_url,
      path: posted.path,
      line: posted.line ?? posted.original_line ?? null,
      analysisId: null,
      diagramId: null,
      nodeId: null,
      nodeLabel: null,
    });
  }

  async function postSingle(ref: PrRef, comment: DraftComment) {
    const posted = await github.createComment(ref, comment.headSha, comment);
    recordPosted(ref, comment.headSha, posted);
    publish(ref);
  }

  /** `checkedSha` is the commit the user compared the comment against, which must still be the latest. */
  async function keepPending(ref: PrRef, id: string, checkedSha: string) {
    if ((await github.headSha(ref)) !== checkedSha) throw new Error("This PR has new commits. Check the comment's line again.");
    store.updatePendingComment(id, { headSha: checkedSha });
    publish(ref);
  }

  /** `headSha` is the commit the reviewer was shown: a review must not land on code they never saw. */
  async function submitReview(ref: PrRef, headSha: string, event: "COMMENT" | "APPROVE" | "REQUEST_CHANGES", body: string) {
    if ((await github.headSha(ref)) !== headSha) throw new Error("This PR has new commits. Review them, then submit.");
    const pending = store.pendingComments(ref);
    // A review has one commit, and a draft's line numbers only hold on the commit it was written on.
    if (pending.some((comment) => comment.headSha !== headSha)) {
      throw new Error('Some pending comments were written on an older commit. Keep or delete them under "Pending comments to check", then submit.');
    }
    const reviewId = await github.submitReview(
      ref,
      headSha,
      event,
      body,
      pending.map(({ id: _id, createdAt: _createdAt, ...draft }) => draft),
    );
    // GitHub has the review now: a later failure must not leave these drafts to be posted again.
    store.removePendingComments(pending.map((comment) => comment.id));
    if (pending.length > 0) {
      try {
        for (const comment of await github.reviewComments(ref, reviewId)) recordPosted(ref, headSha, comment);
      } catch (error) {
        bb.log.warn(`review ${reviewId} is posted, but its comments are not in the retro feed: ${String(error)}`);
      }
    }
    publish(ref);
    return { posted: pending.length };
  }

  async function reply(ref: PrRef, commentDatabaseId: number, body: string) {
    const headSha = await github.headSha(ref);
    const posted = await github.reply(ref, commentDatabaseId, body);
    recordPosted(ref, headSha, posted);
    publish(ref);
  }

  /** Replaces a posted comment's text. */
  async function editBody(ref: PrRef, commentDatabaseId: number, body: string) {
    const text = stripMarker(body).trim();
    if (text === "") throw new Error("A comment can't be empty.");
    await github.updateCommentBody(ref, commentDatabaseId, text);
    const stored = store.commentByGithubId(commentDatabaseId);
    if (stored) store.updateComment(stored.id, { body: text });
    publish(ref);
  }

  async function setThreadResolved(ref: PrRef, threadId: string, resolved: boolean, githubCommentIds: number[]) {
    await github.setThreadResolved(threadId, resolved);
    for (const githubId of githubCommentIds) {
      const stored = store.commentByGithubId(githubId);
      if (stored) store.updateComment(stored.id, { status: resolved ? "resolved" : "open" });
    }
    publish(ref);
  }

  /** After a new analysis, pins whose node or table is no longer on their diagram tab become outdated. */
  function reconcileDiagramPins(analysisId: string) {
    const analysis = store.analysis(analysisId);
    const graph = analysis?.result?.graph;
    if (!analysis || !graph) {
      return;
    }

    const live = new Set(
      diagramTabs(graph).flatMap((tab) => [...commentTargets(graph, tab).keys()].map((id) => `${tab.id}/${id}`)),
    );
    for (const comment of store.commentsForPr(analysis.ref, "diagram")) {
      if (comment.status === "resolved") continue;
      const key = `${comment.diagramId}/${comment.nodeId}`;
      const next = live.has(key) ? "open" : "outdated";
      if (comment.status !== next) store.updateComment(comment.id, { status: next });
    }
    publish(analysis.ref);
  }

  return {
    postSingle,
    keepPending,
    submitReview,
    reply,
    editBody,
    setThreadResolved,
    reconcileDiagramPins,
    publish,
  };
}

export type Comments = ReturnType<typeof createComments>;
