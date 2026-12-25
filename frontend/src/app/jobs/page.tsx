"use client";

import * as React from "react";
import { Plus, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { DemoNotice } from "@/components/shared/demo-notice";
import { SearchInput } from "@/components/shared/search-input";
import { FilterBar } from "@/components/shared/filter-bar";
import { DataTable, type ColumnDef } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ModalContent, ModalRoot, ModalTrigger } from "@/components/ui/modal";
import { DrawerPanel, DrawerRoot } from "@/components/ui/drawer";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import {
  useDemoStore,
  type JobRecord,
  type JobStatus,
} from "@/lib/demo-store";

function statusVariant(status: JobStatus) {
  if (status === "open") return "success";
  if (status === "paused") return "warning";
  if (status === "closed") return "destructive";
  return "secondary";
}

export default function JobsPage() {
  const { jobs, addJob, updateJob, deleteJob } = useDemoStore();
  const { notify } = useToast();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [deptFilter, setDeptFilter] = React.useState("all");
  const [selectedJob, setSelectedJob] = React.useState<JobRecord | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<JobRecord | null>(null);

  // Create form state
  const [title, setTitle] = React.useState("");
  const [department, setDepartment] = React.useState("Engineering");
  const [location, setLocation] = React.useState("Remote");
  const [employmentType, setEmploymentType] =
    React.useState<JobRecord["employmentType"]>("Full-time");
  const [salaryRange, setSalaryRange] = React.useState("$130k – $160k");
  const [hiringManager, setHiringManager] = React.useState("Elena Vance");
  const [description, setDescription] = React.useState("");
  const [reqText, setReqText] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  const departments = React.useMemo(() => {
    const uniq = Array.from(new Set(jobs.map((j) => j.department)));
    return [
      { label: "All Departments", value: "all" },
      ...uniq.map((d) => ({ label: d, value: d })),
    ];
  }, [jobs]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      const okQ =
        !q ||
        j.title.toLowerCase().includes(q) ||
        j.department.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q);
      const okStatus = statusFilter === "all" || j.status === statusFilter;
      const okDept = deptFilter === "all" || j.department === deptFilter;
      return okQ && okStatus && okDept;
    });
  }, [jobs, search, statusFilter, deptFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setFormError("Job title must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 20) {
      setFormError("Please enter a job description (at least 20 characters).");
      return;
    }
    const requirements = reqText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (requirements.length === 0) {
      setFormError("Add at least one requirement (one per line).");
      return;
    }

    addJob({
      title: title.trim(),
      department: department.trim() || "General",
      location: location.trim() || "Remote",
      employmentType,
      salaryRange: salaryRange.trim() || "Competitive",
      status: "open",
      hiringManager: hiringManager.trim() || "TBD",
      description: description.trim(),
      requirements,
    });
    notify({ title: "Job created (demo)", description: title.trim() });
    setTitle("");
    setDescription("");
    setReqText("");
    setFormError(null);
    setCreateOpen(false);
  };

  const columns: ColumnDef<JobRecord>[] = [
    {
      key: "title",
      header: "Role",
      sortable: true,
      sortValue: (j) => j.title,
      render: (j) => (
        <div>
          <p className="font-medium text-foreground">{j.title}</p>
          <p className="text-xs text-muted-foreground">
            {j.department} · {j.location}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (j) => j.status,
      render: (j) => (
        <Badge variant={statusVariant(j.status)} className="capitalize">
          {j.status}
        </Badge>
      ),
    },
    {
      key: "applicants",
      header: "Applicants",
      sortable: true,
      sortValue: (j) => j.applicants,
      render: (j) => (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium">
          <Users className="h-3.5 w-3.5 text-muted-foreground" />
          {j.applicants}
        </span>
      ),
    },
    {
      key: "comp",
      header: "Compensation",
      render: (j) => (
        <span className="text-xs text-muted-foreground">{j.salaryRange}</span>
      ),
    },
    {
      key: "manager",
      header: "Hiring Manager",
      render: (j) => <span className="text-sm">{j.hiringManager}</span>,
    },
    {
      key: "posted",
      header: "Posted",
      headerClassName: "text-right",
      className: "text-right text-xs text-muted-foreground",
      render: (j) => j.postedAt,
    },
  ];

  const activeDetail = selectedJob
    ? jobs.find((j) => j.id === selectedJob.id) ?? null
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Manage job requisitions, edit job descriptions, requirements, and publication status."
        actions={
          <ModalRoot open={createOpen} onOpenChange={setCreateOpen}>
            <ModalTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Create Job
              </Button>
            </ModalTrigger>
            <ModalContent
              title="Create New Job Requisition"
              description="Adds a new job to the interactive demo store with validation."
              className="max-w-xl"
            >
              <form onSubmit={handleCreate} className="space-y-4">
                {formError && (
                  <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                    {formError}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-medium">Job Title *</label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Senior Frontend Engineer"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Department</label>
                    <Input
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Location</label>
                    <Input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Type</label>
                    <select
                      value={employmentType}
                      onChange={(e) =>
                        setEmploymentType(
                          e.target.value as JobRecord["employmentType"]
                        )
                      }
                      className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Salary Range</label>
                    <Input
                      value={salaryRange}
                      onChange={(e) => setSalaryRange(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-medium">Hiring Manager</label>
                    <Input
                      value={hiringManager}
                      onChange={(e) => setHiringManager(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-medium">
                      Job Description *
                    </label>
                    <Textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe responsibilities, mission, and team context..."
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-medium">
                      Requirements (one per line) *
                    </label>
                    <Textarea
                      value={reqText}
                      onChange={(e) => setReqText(e.target.value)}
                      placeholder={"5+ years TypeScript & React\nStrong API design instincts"}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Create Job</Button>
                </div>
              </form>
            </ModalContent>
          </ModalRoot>
        }
      />

      <DemoNotice />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search jobs by title, department, or location..."
          className="lg:max-w-sm"
        />
        <FilterBar
          hasActiveFilters={
            search !== "" || statusFilter !== "all" || deptFilter !== "all"
          }
          onReset={() => {
            setSearch("");
            setStatusFilter("all");
            setDeptFilter("all");
          }}
          filters={[
            {
              id: "status",
              label: "Status",
              value: statusFilter,
              onChange: setStatusFilter,
              options: [
                { label: "All", value: "all" },
                { label: "Open", value: "open" },
                { label: "Paused", value: "paused" },
                { label: "Draft", value: "draft" },
                { label: "Closed", value: "closed" },
              ],
            },
            {
              id: "department",
              label: "Department",
              value: deptFilter,
              onChange: setDeptFilter,
              options: departments,
            },
          ]}
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        onRowClick={(row) => setSelectedJob(row)}
      />

      {/* Job Detail & Description Editor Drawer */}
      <DrawerRoot
        open={activeDetail !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedJob(null);
        }}
      >
        <DrawerPanel
          side="right"
          title={activeDetail?.title ?? "Job Details"}
          description="Edit description, status, or requirements in the demo store."
          className="max-w-lg"
        >
          {activeDetail && (
            <div className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={statusVariant(activeDetail.status)} className="capitalize">
                    {activeDetail.status}
                  </Badge>
                  <Badge variant="outline">{activeDetail.applicants} applicants</Badge>
                </div>
                <select
                  value={activeDetail.status}
                  aria-label="Change job status"
                  onChange={(e) => {
                    updateJob(activeDetail.id, {
                      status: e.target.value as JobStatus,
                    });
                    notify({
                      title: "Job status updated",
                      description: `${activeDetail.title} → ${e.target.value}`,
                    });
                  }}
                  className="h-8 rounded-md border border-input bg-card px-2.5 text-xs font-medium"
                >
                  <option value="open">Open</option>
                  <option value="paused">Paused</option>
                  <option value="draft">Draft</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Job Description Editor
                </label>
                <Textarea
                  value={activeDetail.description}
                  onChange={(e) =>
                    updateJob(activeDetail.id, { description: e.target.value })
                  }
                  className="min-h-[140px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Requirements (one per line)
                </label>
                <Textarea
                  value={activeDetail.requirements.join("\n")}
                  onChange={(e) =>
                    updateJob(activeDetail.id, {
                      requirements: e.target.value.split("\n"),
                    })
                  }
                  className="min-h-[120px]"
                />
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteTarget(activeDetail)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Job
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    notify({
                      title: "Job saved (demo)",
                      description: "Changes stored in your local session.",
                    });
                    setSelectedJob(null);
                  }}
                >
                  Done Editing
                </Button>
              </div>
            </div>
          )}
        </DrawerPanel>
      </DrawerRoot>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete job requisition?"
        description={`Remove "${deleteTarget?.title ?? ""}" from the demo store?`}
        confirmLabel="Delete Job"
        onConfirm={() => {
          if (deleteTarget) {
            deleteJob(deleteTarget.id);
            setSelectedJob(null);
            notify({
              title: "Job removed",
              description: deleteTarget.title,
              kind: "warning",
            });
          }
        }}
      />
    </div>
  );
}
