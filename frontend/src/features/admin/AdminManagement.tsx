"use client";

import { useEffect, useState } from "react";
import { adminRequest } from "./admin-auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHead, Panel, Field } from "./admin-ui";

export { AdminAnnouncements } from "./AdminAnnouncements";
export { AdminActivity as AdminAudit } from "./AdminActivity";

type WorkspaceSettings = {
  company: string;
  email: string;
  phone: string;
  reservationFee: number;
  accessMonths: number;
};

export function AdminSettings() {
  const [settings, setSettings] = useState<WorkspaceSettings | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    adminRequest<WorkspaceSettings>("/settings")
      .then((value) => {
        if (active) setSettings(value);
      })
      .catch((failure) => {
        if (active)
          setError(
            failure instanceof Error ? failure.message : "Could not load workspace settings.",
          );
      });
    return () => {
      active = false;
    };
  }, [retry]);

  if (settings) return <SettingsForm initial={settings} />;
  return (
    <Panel title="Workspace settings">
      <div className="admin-panel-body">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Button
              variant="outline"
              onClick={() => {
                setError("");
                setRetry((value) => value + 1);
              }}
            >
              Try again
            </Button>
          </>
        ) : (
          <p role="status">Loading workspace settings…</p>
        )}
      </div>
    </Panel>
  );
}

function SettingsForm({ initial }: { initial: WorkspaceSettings }) {
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await adminRequest<typeof settings>("/settings", {
        method: "POST",
        body: JSON.stringify({
          company: settings.company,
          email: settings.email,
          phone: settings.phone,
        }),
      });
      setSettings(saved);
      toast.success("Settings saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save settings. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead
        title="Workspace settings"
        description="Manage your company profile and view the annual access price."
      />
      <Panel
        title="Company profile"
        description="Saved securely to MIRAI and shared across your admin team."
      >
        <form className="admin-panel-body admin-form" onSubmit={save}>
          <fieldset disabled={busy} className="admin-form border-0 p-0 m-0 min-w-0">
            <Field label="Company name">
              <input
                required
                maxLength={100}
                value={settings.company}
                onChange={(e) => setSettings({ ...settings, company: e.target.value })}
              />
            </Field>
            <Field label="Support email">
              <input
                required
                type="email"
                maxLength={254}
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              />
            </Field>
            <Field label="Support phone">
              <input
                type="tel"
                maxLength={40}
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              />
            </Field>
            <div className="admin-form-grid">
              <Field label="Annual catalogue access (₦)">
                <input type="number" readOnly aria-readonly="true" value={30000} />
              </Field>
              <Field label="Access duration (months)">
                <input type="number" readOnly aria-readonly="true" value={12} />
              </Field>
            </div>
            <p className="text-sm text-muted-foreground">
              Mirai Pass covers all published plots for 12 months. Buyers pay in monthly
              installments. Land purchases are separate.
            </p>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button className="self-start" disabled={busy}>
              {busy ? "Saving…" : "Save settings"}
            </Button>
          </fieldset>
        </form>
      </Panel>
    </>
  );
}
