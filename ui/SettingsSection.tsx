// The settings form: every PR X-ray setting in one card with one Save button.
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { experimental_ProviderModelPicker as ProviderModelPicker, useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import type { rpcContract, SavedSettings, SettingsChanges } from "../shared/contract";
import type { ModelSelection } from "../shared/schema";
import { SETTING_COPY } from "../shared/settings";
import { ReportBugFooter } from "./ReportBug";
import { changedSettings, patternError } from "./settings-draft";
import { errorMessage } from "./useReview";

type Connection = {
  identity: { login: string; source: "token" | "gh" } | null;
  identityError: string | null;
};

type Loaded = Connection & {
  pickerSeed: ModelSelection | null;
  saved: SavedSettings;
};

/**
 * bb draws its own card for these fields and saves them on blur, with no option to turn it off.
 * Hidden only while this form is showing, so it is still there if the form can't load or bb changes its markup.
 */
const HIDE_BB_FIELDS = `[data-testid="plugin-detail-pr-xray"] > :has([data-settings-anchor="${SETTING_COPY.githubToken.label}"]) { display: none; }`;

/** One setting: words on the left, its control on the right, like bb's own settings. */
function SettingRow({ title, description, children }: { title: ReactNode; description: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 @min-[36rem]/settings:flex-row @min-[36rem]/settings:items-start @min-[36rem]/settings:justify-between @min-[36rem]/settings:gap-5">
      <div className="min-w-0 flex-1">
        <div className="text-sm">{title}</div>
        <div className="mt-0.5 max-w-prose text-xs leading-snug text-muted-foreground">{description}</div>
      </div>
      {children}
    </div>
  );
}

function ModelSetting(props: {
  title: string;
  description: string;
  selection: ModelSelection | null;
  pickerSeed: ModelSelection | null;
  disabled: boolean;
  onChange: (selection: ModelSelection | null) => void;
}) {
  const { title, description, selection, pickerSeed, disabled, onChange } = props;
  return (
    <SettingRow title={title} description={description}>
      <div role="group" aria-label={title} className="flex shrink-0 flex-wrap items-center gap-2">
        {selection ? (
          <>
            <ProviderModelPicker
              disabled={disabled}
              value={{
                providerId: selection.providerId,
                model: selection.model,
                reasoningLevel: selection.reasoningLevel as never,
                ...(selection.serviceTier ? { serviceTier: selection.serviceTier as never } : {}),
              }}
              onChange={(value) =>
                onChange({
                  providerId: value.providerId,
                  model: value.model,
                  reasoningLevel: value.reasoningLevel,
                  ...(value.serviceTier ? { serviceTier: value.serviceTier } : {}),
                })
              }
            />
            <Button size="sm" variant="outline" disabled={disabled} onClick={() => onChange(null)}>
              Use bb default
            </Button>
          </>
        ) : (
          <>
            <span className="text-xs text-muted-foreground">bb default</span>
            {pickerSeed ? (
              <Button size="sm" variant="outline" disabled={disabled} onClick={() => onChange(pickerSeed)}>
                Choose a model
              </Button>
            ) : null}
          </>
        )}
      </div>
    </SettingRow>
  );
}

const FIELD_CLASS = "h-8 w-full text-xs @min-[36rem]/settings:w-64";

function TextSetting(props: {
  copy: { label: string; description: string };
  value: string;
  error?: string | null;
  disabled: boolean;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  const { copy, value, error, disabled, onChange, onEnter } = props;
  return (
    <SettingRow title={copy.label} description={copy.description}>
      <div className="shrink-0 space-y-1">
        <Input
          className={FIELD_CLASS}
          aria-label={copy.label}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          spellCheck={false}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && onEnter()}
        />
        {error ? (
          <p role="alert" className="text-xs text-destructive @min-[36rem]/settings:w-64">
            {error}
          </p>
        ) : null}
      </div>
    </SettingRow>
  );
}

function tokenPlaceholder(tokenSet: boolean, removing: boolean): string {
  if (removing) {
    return "Removed when you save";
  }

  if (tokenSet) {
    return "Saved. Paste to replace";
  }

  return "Using your gh login";
}

/** `edit` is the unsaved token, or null to remove the saved one. */
function TokenSetting(props: {
  connection: Connection;
  tokenSet: boolean;
  edit: string | null | undefined;
  disabled: boolean;
  onChange: (token: string | null) => void;
  onEnter: () => void;
}) {
  const { connection, tokenSet, edit, disabled, onChange, onEnter } = props;
  const { label, description } = SETTING_COPY.githubToken;
  return (
    <SettingRow
      title={label}
      description={
        <div className="space-y-1.5">
          <p>{description}</p>
          <ConnectionStatus {...connection} />
        </div>
      }
    >
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Input
          type="password"
          className={FIELD_CLASS}
          aria-label={label}
          autoComplete="off"
          placeholder={tokenPlaceholder(tokenSet, edit === null)}
          value={edit ?? ""}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => event.key === "Enter" && onEnter()}
        />
        {tokenSet && edit !== null ? (
          <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange(null)}>
            Remove token
          </Button>
        ) : null}
      </div>
    </SettingRow>
  );
}

const SOURCE_LABEL = { token: "this token", gh: "your gh login" };

function ConnectionStatus({ identity, identityError }: Connection) {
  if (!identity) {
    return <span className="text-destructive">{identityError}</span>;
  }

  return (
    <span className="flex items-center gap-1.5">
      <Icon name="CircleCheck" className="size-3.5 shrink-0" />
      <span>
        Connected as <span className="font-medium text-foreground">@{identity.login}</span> via {SOURCE_LABEL[identity.source]}.
      </span>
    </span>
  );
}

/** The footer sits outside the form so the bug link stays reachable while settings load or fail to load. */
export function SettingsSection() {
  return (
    <div className="space-y-6">
      <SettingsForm />
      <ReportBugFooter />
    </div>
  );
}

function SettingsForm() {
  const rpc = useRpc<typeof rpcContract>();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [edits, setEdits] = useState<SettingsChanges>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await rpc.call("settings.get");
    setLoaded(result);
  }, [rpc]);
  const load = useCallback(() => {
    setError(null);
    refresh().catch((cause: unknown) => setError(errorMessage(cause)));
  }, [refresh]);
  useEffect(load, [load]);
  useRealtime("settings-changed", load);

  if (!loaded && error) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
        {error}
        <Button size="sm" variant="outline" className="text-foreground" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  if (!loaded) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const { pickerSeed, saved } = loaded;
  const values = { ...saved, ...edits };
  const changes = changedSettings(saved, edits);
  const dirty = Object.keys(changes).length > 0;
  const invalidPattern = patternError(values.ticketUrlPattern);
  const canSave = dirty && !saving && invalidPattern === null;
  const edit = (change: SettingsChanges) => setEdits((current) => ({ ...current, ...change }));

  const save = async () => {
    if (!canSave) {
      return;
    }

    setSaving(true);
    try {
      await rpc.call("settings.save", changes);
      // The edits stay on screen until the saved values are back.
      await refresh();
      setEdits({});
      toast.success("Settings saved");
    } catch (cause) {
      toast.error(errorMessage(cause));
      // Some of the changes may have been saved. The edits stay, so Save retries the rest.
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="@container/settings rounded-lg border border-border bg-card">
      <style>{HIDE_BB_FIELDS}</style>
      <div className="space-y-4 px-4 py-3.5">
        <TokenSetting
          connection={loaded}
          tokenSet={saved.tokenSet}
          edit={edits.githubToken}
          disabled={saving}
          onChange={(githubToken) => edit({ githubToken })}
          onEnter={() => void save()}
        />
        <TextSetting
          copy={SETTING_COPY.notionProjectProperty}
          value={values.notionProjectProperty}
          disabled={saving}
          onChange={(notionProjectProperty) => edit({ notionProjectProperty })}
          onEnter={() => void save()}
        />
        <TextSetting
          copy={SETTING_COPY.ticketUrlPattern}
          value={values.ticketUrlPattern}
          error={invalidPattern}
          disabled={saving}
          onChange={(ticketUrlPattern) => edit({ ticketUrlPattern })}
          onEnter={() => void save()}
        />
        <ModelSetting
          title="Analysis and chat model"
          description="Used for grouping, explanations, diagrams and questions about a PR. A mid-size model is usually enough."
          selection={values.analysis}
          pickerSeed={pickerSeed}
          disabled={saving}
          onChange={(analysis) => edit({ analysis })}
        />
        <ModelSetting
          title="AI tagging model"
          description="Used when “AI tag” categorises a comment. Your cheapest model is usually enough."
          selection={values.tagging}
          pickerSeed={pickerSeed}
          disabled={saving}
          onChange={(tagging) => edit({ tagging })}
        />
        <div className="flex items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <label htmlFor="skip-trust-prompts" className="block text-sm">
              Skip trust prompts
            </label>
            <p id="skip-trust-prompts-description" className="mt-0.5 max-w-prose text-xs leading-snug text-muted-foreground">
              Agents will run on any PR without asking first, even when they read text other people wrote, which can try to
              prompt-inject them. This includes “Fix all open comments” and “Include others’ comments”, which run an agent that can push to the branch.
            </p>
          </div>
          <Checkbox
            id="skip-trust-prompts"
            className="mt-0.5"
            checked={values.skipTrustPrompts}
            disabled={saving}
            onCheckedChange={(checked) => edit({ skipTrustPrompts: checked === true })}
            aria-describedby="skip-trust-prompts-description"
          />
        </div>
      </div>
      <div className="flex min-h-13 flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-2.5">
        <span role="status" className="mr-auto text-xs text-warning-text">
          {dirty ? "Unsaved changes" : null}
        </span>
        {dirty ? (
          <Button size="sm" variant="ghost" disabled={saving} onClick={() => setEdits({})}>
            Discard
          </Button>
        ) : null}
        <Button size="sm" disabled={!canSave} onClick={() => void save()}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
