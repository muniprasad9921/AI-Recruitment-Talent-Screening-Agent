"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { SearchInput } from "@/components/shared/search-input";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalContent, ModalRoot, ModalTrigger } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useDemoStore, type TeamMemberRecord } from "@/lib/demo-store";

const ROLES: TeamMemberRecord["role"][] = [
  "Owner",
  "Admin",
  "Recruiter",
  "Hiring Manager",
  "Interviewer",
  "Viewer",
];

export default function TeamPage() {
  const { team, inviteMember, updateMemberRole, removeMember } =
    useDemoStore();
  const { notify } = useToast();

  const [search, setSearch] = React.useState("");
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<TeamMemberRecord["role"]>("Recruiter");
  const [department, setDepartment] = React.useState("Talent Acquisition");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [removeTarget, setRemoveTarget] =
    React.useState<TeamMemberRecord | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return team.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
    );
  }, [team, search]);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError("Please enter a valid full name.");
      return;
    }
    if (!email.includes("@")) {
      setFormError("Please enter a valid email address.");
      return;
    }
    inviteMember(name.trim(), email.trim(), role, department.trim() || "General");
    notify({ title: "Team invite added (demo)", description: email.trim() });
    setName("");
    setEmail("");
    setFormError(null);
    setInviteOpen(false);
  };

  const columns: ColumnDef<TeamMemberRecord>[] = [
    {
      key: "member",
      header: "Member",
      sortable: true,
      sortValue: (m) => m.name,
      render: (m) => (
        <div>
          <p className="font-medium text-foreground">{m.name}</p>
          <p className="text-xs text-muted-foreground">{m.email}</p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (m) => <span className="text-sm">{m.department}</span>,
    },
    {
      key: "role",
      header: "Role",
      render: (m) => (
        <select
          aria-label={`Role for ${m.name}`}
          value={m.role}
          onChange={(e) => {
            updateMemberRole(m.id, e.target.value as TeamMemberRecord["role"]);
            notify({
              title: "Role updated (demo)",
              description: `${m.name} → ${e.target.value}`,
            });
          }}
          className="h-8 rounded-md border border-input bg-card px-2 text-xs font-medium"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <Badge
          variant={m.status === "active" ? "success" : "warning"}
          className="capitalize"
        >
          {m.status}
        </Badge>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (m) => (
        <span className="text-xs text-muted-foreground">{m.joinedAt}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      headerClassName: "text-right",
      className: "text-right",
      render: (m) => (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove ${m.name}`}
          onClick={() => setRemoveTarget(m)}
        >
          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management"
        description="Manage workspace members, RBAC role assignments, and pending invitations."
        actions={
          <ModalRoot open={inviteOpen} onOpenChange={setInviteOpen}>
            <ModalTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Invite Member
              </Button>
            </ModalTrigger>
            <ModalContent
              title="Invite Team Member"
              description="Adds an invited member row to the local demo workspace."
            >
              <form onSubmit={handleInvite} className="space-y-3">
                {formError && (
                  <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {formError}
                  </p>
                )}
                <label className="block space-y-1 text-xs">
                  <span className="font-medium">Full Name</span>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jordan Lee"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-medium">Work Email</span>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jordan.lee@company.com"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Role</span>
                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as TeamMemberRecord["role"])
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Department</span>
                    <Input
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setInviteOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Send Demo Invite</Button>
                </div>
              </form>
            </ModalContent>
          </ModalRoot>
        }
      />

      <DemoNotice />

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search team members..."
        className="max-w-sm"
      />

      <DataTable data={filtered} columns={columns} />

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove team member?"
        description={`Remove "${removeTarget?.name ?? ""}" from this demo workspace?`}
        confirmLabel="Remove Member"
        onConfirm={() => {
          if (removeTarget) {
            removeMember(removeTarget.id);
            notify({
              title: "Member removed (demo)",
              description: removeTarget.name,
              kind: "warning",
            });
          }
        }}
      />
    </div>
  );
}
