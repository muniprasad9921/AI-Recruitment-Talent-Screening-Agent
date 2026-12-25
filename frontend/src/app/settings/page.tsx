"use client";

import * as React from "react";
import { RotateCcw, Save } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useDemoStore } from "@/lib/demo-store";

export default function SettingsPage() {
  const { settings, updateSettings, resetDemoData } = useDemoStore();
  const { notify } = useToast();

  const [resetOpen, setResetOpen] = React.useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (settings.orgName.trim().length < 2) {
      notify({
        title: "Validation error",
        description: "Organization name must be at least 2 characters.",
        kind: "error",
      });
      return;
    }
    notify({
      title: "Settings saved (demo)",
      description: "Applied to the current local session.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Organization preferences, fairness & security guardrails, and demo session management."
      />

      <DemoNotice />

      <TabsRoot defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">Organization</TabsTrigger>
          <TabsTrigger value="guardrails">AI &amp; Security Guardrails</TabsTrigger>
          <TabsTrigger value="danger">Demo Reset</TabsTrigger>
        </TabsList>

        <TabsPanel value="general">
          <Card className="max-w-2xl shadow-card">
            <CardHeader>
              <CardTitle>Organization Profile</CardTitle>
              <CardDescription>
                Default workspace configuration for local exploration.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium">Organization Name</span>
                  <Input
                    value={settings.orgName}
                    onChange={(e) => updateSettings({ orgName: e.target.value })}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Timezone</span>
                    <Input
                      value={settings.timezone}
                      onChange={(e) =>
                        updateSettings({ timezone: e.target.value })
                      }
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Data Retention (days)</span>
                    <Input
                      type="number"
                      min={30}
                      max={3650}
                      value={settings.retentionDays}
                      onChange={(e) =>
                        updateSettings({
                          retentionDays: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
                <Button type="submit" size="sm">
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsPanel>

        <TabsPanel value="guardrails">
          <Card className="max-w-2xl shadow-card">
            <CardHeader>
              <CardTitle>Fairness &amp; Review Defaults</CardTitle>
              <CardDescription>
                Preferences enforced when backend AI &amp; interview services connect.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                {
                  key: "blindScoringDefault" as const,
                  label: "Blind AI scoring mode",
                  desc: "Strip candidate names and demographic markers prior to rubric evaluation.",
                },
                {
                  key: "blindFeedbackDefault" as const,
                  label: "Blind interview feedback",
                  desc: "Hide peer scorecards until an interviewer submits their own.",
                },
                {
                  key: "requireRejectionReason" as const,
                  label: "Require structured rejection reason",
                  desc: "Enforce reason codes before moving candidates to Rejected.",
                },
                {
                  key: "emailNotifications" as const,
                  label: "Recruiter email alerts",
                  desc: "Send digests for overdue scorecards and HITL approvals.",
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-4 rounded-lg border bg-muted/25 p-3.5"
                >
                  <div>
                    <p className="font-medium text-foreground">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings[item.key]}
                    onChange={(e) =>
                      updateSettings({ [item.key]: e.target.checked })
                    }
                    className="mt-1 h-4 w-4 accent-[#4338CA]"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </TabsPanel>

        <TabsPanel value="danger">
          <Card className="max-w-2xl border-destructive/30 shadow-card">
            <CardHeader>
              <CardTitle>Reset Local Demo Store</CardTitle>
              <CardDescription>
                Restore all jobs, candidates, interviews, team invites, and agent
                runs back to their initial seeded values.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setResetOpen(true)}
              >
                <RotateCcw className="h-4 w-4" />
                Reset Demo Data
              </Button>
            </CardContent>
          </Card>
        </TabsPanel>
      </TabsRoot>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset all demo data?"
        description="Every job, note, scorecard, upload, and approval edit in this session will revert to the initial sample dataset."
        confirmLabel="Reset Data"
        onConfirm={() => {
          resetDemoData();
          notify({
            title: "Demo data restored",
            description: "Session state reset to defaults.",
            kind: "info",
          });
        }}
      />
    </div>
  );
}
