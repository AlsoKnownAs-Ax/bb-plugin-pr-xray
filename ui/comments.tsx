// GitHub-style comment UI: threads, the composer, and pending drafts.
import { useState, type KeyboardEvent } from "react";
import { experimental_VoiceInputTextarea as VoiceInputTextarea, useBbNavigate } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TEXTAREA_CLASS } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { isViewer } from "../shared/fix-scope";
import type {
  FixScope,
  PendingComment,
  PrRef,
  ReviewThread,
} from "../shared/schema";
import { useAgentConfirmContext } from "./agent-confirm";
import { AgentDeclined } from "./agent-trust";
import { SafeMarkdown } from "./SafeMarkdown";
import { errorMessage, type Rpc } from "./useReview";

// Left in GitHub comments by older versions that had tags.
const MARKER = /\n*<!-- pr-xray: tag=[a-z-]+ -->\s*$/u;

export function Composer({
  placeholder,
  initial = "",
  suggestion,
  autoFocus = true,
  actions,
  onCancel,
}: {
  placeholder: string;
  initial?: string;
  /** Lines to seed a ```suggestion block with. */
  suggestion?: string[] | null;
  autoFocus?: boolean;
  actions: { label: string; primary?: boolean; run: (body: string) => Promise<void> }[];
  onCancel?: () => void;
}) {
  const [body, setBody] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [dictating, setDictating] = useState(false);
  const submit = async (run: (body: string) => Promise<void>) => {
    if (body.trim() === "" || busy || dictating) return;
    setBusy(true);
    try {
      await run(body);
      setBody("");
    } catch (error) {
      if (!(error instanceof AgentDeclined)) toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      const primary = actions.find((action) => action.primary) ?? actions[0];
      if (primary) void submit(primary.run);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel?.();
    }
  };
  return (
    <div className="space-y-2 rounded-md border border-border bg-card p-2">
      <VoiceInputTextarea
        value={body}
        onValueChange={setBody}
        onVoiceInputActiveChange={setDictating}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={cn(TEXTAREA_CLASS, "min-h-20 text-sm")}
      />
      <div className="flex flex-wrap items-center gap-2">
        {suggestion ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setBody((current) => `${current}${current ? "\n" : ""}\`\`\`suggestion\n${suggestion.join("\n")}\n\`\`\``)}
          >
            <Icon name="FileDiff" />
            Suggest change
          </Button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {onCancel ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
          ) : null}
          {actions.map((action) => (
            <Button
              key={action.label}
              type="button"
              size="sm"
              variant={action.primary ? "default" : "outline"}
              disabled={busy || dictating || body.trim() === ""}
              onClick={() => void submit(action.run)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ThreadView({
  rpc,
  prRef,
  thread,
  viewer,
}: {
  rpc: Rpc;
  prRef: PrRef;
  thread: ReviewThread;
  viewer: string;
}) {
  const navigate = useBbNavigate();
  const settled = thread.isOutdated || thread.isResolved;
  const [collapsed, setCollapsed] = useState(settled);
  const [replying, setReplying] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = thread.comments[0];
  const mine = thread.comments.some((comment) => isViewer(comment.author, viewer));
  const othersCommented = thread.comments.some((comment) => !isViewer(comment.author, viewer));
  const { confirmAgent, confirmOthersComments } = useAgentConfirmContext();

  const resolve = async () => {
    setBusy(true);
    try {
      await rpc.call("thread.resolve", {
        ref: prRef,
        threadId: thread.id,
        resolved: !thread.isResolved,
        commentDatabaseIds: thread.comments.map((comment) => comment.databaseId),
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const fix = async (scope: FixScope) => {
    if (!(await (scope === "mine" ? confirmAgent("fix") : confirmOthersComments()))) return;
    setBusy(true);
    try {
      const { threadId, resolveError } = await rpc.call("fix.thread", { ref: prRef, threadId: thread.id, scope });
      // Stay on the review; the fix runs in the background.
      toast.success("Started a fix thread", { action: { label: "Open", onClick: () => navigate.toThread(threadId) } });
      if (resolveError) {
        toast.error(`The comment thread stays open. ${resolveError}`);
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cn(
        "my-2 max-w-3xl overflow-hidden rounded-lg border border-border font-sans text-sm shadow-xs",
        settled ? "bg-muted/30" : "bg-card",
      )}
    >
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-state-hover",
          !collapsed && "border-b",
          settled ? "border-border text-muted-foreground" : "border-border text-foreground",
        )}
      >
        <Icon name={collapsed ? "ChevronRight" : "ChevronDown"} className="size-3.5" />
        {settled ? null : <Icon name="MessageSquare" className="size-3.5 shrink-0" />}
        <span className="shrink-0 font-medium text-foreground">{first?.author ?? "comment"}</span>
        <span className={cn("min-w-0 truncate", settled && "text-muted-foreground")}>{first?.body.replace(MARKER, "").split("\n")[0]?.replaceAll("`", "")}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {thread.isOutdated ? <span className="rounded border border-border px-1.5">outdated</span> : null}
          {thread.isResolved ? <span className="rounded border border-border px-1.5">resolved</span> : null}
          <span>{thread.comments.length}</span>
          <Icon name="MessageSquare" className="size-3.5" />
        </span>
      </button>
      {collapsed ? null : (
        <div className="space-y-3 px-3 py-3">
          {thread.comments.map((comment) => {
            const isViewerComment = isViewer(comment.author, viewer);
            const isEditing = editingCommentId === comment.id;
            return (
              <div key={comment.id} className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{comment.author}</span>
                  <a href={comment.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {new Date(comment.createdAt).toLocaleString()}
                  </a>
                  {isViewerComment && !isEditing ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto h-6 px-2 text-xs"
                      onClick={() => setEditingCommentId(comment.id)}
                    >
                      Edit
                    </Button>
                  ) : null}
                </div>
                {isEditing ? (
                  <Composer
                    placeholder="Edit comment"
                    initial={comment.body.replace(MARKER, "")}
                    onCancel={() => setEditingCommentId(null)}
                    actions={[
                      {
                        label: "Save",
                        primary: true,
                        run: async (body) => {
                          await rpc.call("comment.edit", { ref: prRef, commentDatabaseId: comment.databaseId, body });
                          setEditingCommentId(null);
                        },
                      },
                    ]}
                  />
                ) : (
                  <SafeMarkdown content={comment.body.replace(MARKER, "")} className="text-sm" />
                )}
              </div>
            );
          })}
          {replying ? (
            <Composer
              placeholder="Reply…"
              onCancel={() => setReplying(false)}
              actions={[
                {
                  label: "Reply",
                  primary: true,
                  run: async (body) => {
                    await rpc.call("thread.reply", { ref: prRef, commentDatabaseId: first!.databaseId, body });
                    setReplying(false);
                  },
                },
              ]}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setReplying(true)}>
                Reply
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void resolve()} disabled={busy}>
                {thread.isResolved ? "Unresolve" : "Resolve"}
              </Button>
              {mine && !thread.isResolved ? (
                <Button size="sm" variant="ghost" onClick={() => void fix("mine")} disabled={busy}>
                  <Icon name="Bot" />
                  Fix with agent
                </Button>
              ) : null}
              {mine && othersCommented && !thread.isResolved ? (
                <Button size="sm" variant="ghost" onClick={() => void fix("all")} disabled={busy}>
                  Include others' comments
                </Button>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PendingView({
  rpc,
  prRef,
  comment,
  note = "Not on GitHub yet; posted when you submit the review.",
  keepOnSha = null,
}: {
  rpc: Rpc;
  prRef: PrRef;
  comment: PendingComment;
  note?: string;
  /** The commit the user checked this comment against, when it can move there. */
  keepOnSha?: string | null;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <div className="my-2 max-w-3xl font-sans">
        <Composer
          placeholder="Edit pending comment (not on GitHub until you submit the review)"
          initial={comment.body}
          onCancel={() => setEditing(false)}
          actions={[
            {
              label: "Save",
              primary: true,
              run: async (body) => {
                await rpc.call("comment.pendingUpdate", { ref: prRef, id: comment.id, body });
                setEditing(false);
              },
            },
          ]}
        />
      </div>
    );
  }
  return (
    <div className="my-2 max-w-3xl rounded-lg border border-warning/50 bg-warning/5 px-3 py-2 font-sans text-sm">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded border border-warning/70 px-1.5 font-medium text-warning-text">pending</span>
        <span>{note}</span>
        <span className="ml-auto flex gap-1">
          {keepOnSha !== null ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                rpc.call("comment.pendingKeep", { ref: prRef, id: comment.id, headSha: keepOnSha }).catch((error: unknown) => toast.error(errorMessage(error)));
              }}
            >
              Keep on latest commit
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              rpc.call("comment.pendingRemove", { ref: prRef, id: comment.id }).catch((error: unknown) =>
                toast.error(errorMessage(error)),
              );
            }}
          >
            Delete
          </Button>
        </span>
      </div>
      <SafeMarkdown content={comment.body} className="text-sm" />
    </div>
  );
}
