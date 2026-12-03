import { Head } from '@inertiajs/react';
import {
    Activity,
    BarChart3,
    CheckCircle2,
    ClipboardList,
    Clock,
    Download,
    FileText,
    FolderOpen,
    HardDrive,
    Printer,
    Share2,
    Users,
} from 'lucide-react';

interface LabeledCount {
    label: string;
    count: number;
}

interface MonthlyTrendItem {
    month: string;
    short: string;
    created: number;
    completed: number;
    printed: number;
}

interface ExtensionItem {
    ext: string;
    count: number;
    bytes: number;
}

interface StatisticsPageProps {
    workLogStats: {
        total: number;
        completed: number;
        in_progress: number;
        pending: number;
        completion_rate: number;
        dlsd_yes: number;
        dlsd_no: number;
        to_print: number;
        printed: number;
        not_queued: number;
        by_work_type: LabeledCount[];
        by_progress_status: LabeledCount[];
        by_survey_type: LabeledCount[];
        monthly_trend: MonthlyTrendItem[];
    };
    workspaceStats: {
        total_files: number;
        total_folders: number;
        total_storage_bytes: number;
        shared_files: number;
        trashed_files: number;
        total_employees: number;
        active_employees: number;
        recent_activities_7d: number;
        top_extensions: ExtensionItem[];
    };
}

function formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const val = bytes / Math.pow(1024, i);
    return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`;
}

function getProgressBarColor(status: string): string {
    switch (status.toLowerCase()) {
        case 'complete':
            return 'bg-emerald-600';
        case 'in progress':
            return 'bg-sky-600';
        case 'pending':
            return 'bg-amber-500';
        case 'file submitted':
            return 'bg-violet-600';
        case 'survey only':
            return 'bg-cyan-600';
        case 'pause':
            return 'bg-rose-600';
        default:
            return 'bg-slate-600';
    }
}

function getWorkTypeColor(type: string): string {
    switch (type) {
        case 'SCHEME':
            return 'bg-indigo-600';
        case 'SURVEY RETURN':
            return 'bg-teal-600';
        case 'SKETCH':
            return 'bg-amber-500';
        default:
            return 'bg-slate-600';
    }
}

export default function StatisticsPage({
    workLogStats,
    workspaceStats,
}: StatisticsPageProps) {
    const totalWorks = workLogStats.total;
    const totalPrintQueue = workLogStats.to_print + workLogStats.printed;
    const printDoneRate =
        totalPrintQueue > 0 ? Math.round((workLogStats.printed / totalPrintQueue) * 100) : 0;
    const dlsdRate =
        totalWorks > 0 ? Math.round((workLogStats.dlsd_yes / totalWorks) * 100) : 0;

    const maxMonthlyValue = Math.max(
        1,
        ...workLogStats.monthly_trend.flatMap((m) => [m.created, m.completed, m.printed])
    );

    const maxSurveyCount = Math.max(
        1,
        ...workLogStats.by_survey_type.map((s) => s.count)
    );

    return (
        <>
            <Head title="Statistics" />

            <div className="flex flex-col gap-6 p-4 md:p-6 max-w-[1650px] mx-auto w-full">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                            <BarChart3 className="size-6 text-emerald-600" />
                            <span>Statistics</span>
                        </h1>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Live overview of Work Logs, Print Queue, Drive Files, and Staff Activity.
                        </p>
                    </div>
                </div>

                {/* Top KPI Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Total Work Logs
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-1">
                                {workLogStats.total}
                            </p>
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                                {workLogStats.completion_rate}% completed ({workLogStats.completed})
                            </p>
                        </div>
                        <div className="size-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                            <ClipboardList className="size-5" />
                        </div>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Print Queue
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-1">
                                {totalPrintQueue}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                    {workLogStats.to_print} to print
                                </span>{' '}
                                ·{' '}
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                    {workLogStats.printed} printed
                                </span>
                            </p>
                        </div>
                        <div className="size-11 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                            <Printer className="size-5" />
                        </div>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                DLSD Downloaded
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-1">
                                {dlsdRate}%
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                {workLogStats.dlsd_yes} Yes · {workLogStats.dlsd_no} No
                            </p>
                        </div>
                        <div className="size-11 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
                            <Download className="size-5" />
                        </div>
                    </div>

                    <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between">
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Files &amp; Storage
                            </p>
                            <p className="text-3xl font-bold text-foreground mt-1">
                                {workspaceStats.total_files}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                {formatBytes(workspaceStats.total_storage_bytes)} across{' '}
                                {workspaceStats.total_folders} folders
                            </p>
                        </div>
                        <div className="size-11 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
                            <HardDrive className="size-5" />
                        </div>
                    </div>
                </div>

                {/* Middle Row: 6-Month Trend + Progress Status Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* 6-Month Work Logs Trend */}
                    <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold text-foreground">
                                    6-Month Work Log Activity
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Jobs added, plans completed, and plans printed per month
                                </p>
                            </div>
                            <div className="flex items-center gap-3 text-[11px] font-medium">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-xs bg-sky-500" />
                                    Added
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-xs bg-emerald-600" />
                                    Completed
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="size-2.5 rounded-xs bg-amber-500" />
                                    Printed
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-6 gap-3 pt-2 items-end h-48">
                            {workLogStats.monthly_trend.map((item) => (
                                <div
                                    key={item.month}
                                    className="flex flex-col items-center gap-2 h-full justify-end"
                                >
                                    <div className="w-full flex items-end justify-center gap-1 h-36 px-1">
                                        <div
                                            title={`Added: ${item.created}`}
                                            style={{
                                                height: `${Math.max(
                                                    item.created > 0 ? 10 : 4,
                                                    Math.round((item.created / maxMonthlyValue) * 100)
                                                )}%`,
                                            }}
                                            className="w-1/3 max-w-4 rounded-t-sm bg-sky-500/85 transition-all"
                                        />
                                        <div
                                            title={`Completed: ${item.completed}`}
                                            style={{
                                                height: `${Math.max(
                                                    item.completed > 0 ? 10 : 4,
                                                    Math.round((item.completed / maxMonthlyValue) * 100)
                                                )}%`,
                                            }}
                                            className="w-1/3 max-w-4 rounded-t-sm bg-emerald-600 transition-all"
                                        />
                                        <div
                                            title={`Printed: ${item.printed}`}
                                            style={{
                                                height: `${Math.max(
                                                    item.printed > 0 ? 10 : 4,
                                                    Math.round((item.printed / maxMonthlyValue) * 100)
                                                )}%`,
                                            }}
                                            className="w-1/3 max-w-4 rounded-t-sm bg-amber-500 transition-all"
                                        />
                                    </div>
                                    <div className="text-center">
                                        <p className="text-xs font-semibold text-foreground">
                                            {item.short}
                                        </p>
                                        <p className="text-[10px] text-muted-foreground">
                                            {item.created}/{item.completed}/{item.printed}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Progress / Status Breakdown */}
                    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                        <div>
                            <h2 className="text-sm font-bold text-foreground">
                                Progress / Status Breakdown
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Distribution across Column 5 statuses
                            </p>
                        </div>

                        <div className="space-y-3">
                            {workLogStats.by_progress_status.map((item) => {
                                const pct =
                                    totalWorks > 0 ? Math.round((item.count / totalWorks) * 100) : 0;
                                return (
                                    <div key={item.label} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium capitalize text-foreground">
                                                {item.label}
                                            </span>
                                            <span className="text-muted-foreground font-mono">
                                                {item.count} ({pct}%)
                                            </span>
                                        </div>
                                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                style={{ width: `${pct}%` }}
                                                className={`h-full rounded-full transition-all ${getProgressBarColor(
                                                    item.label
                                                )}`}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Bottom Row: Scheme/Type + Survey Types + Print & Workspace Summary */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Scheme / Type & Print Status */}
                    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
                        <div className="space-y-3">
                            <div>
                                <h2 className="text-sm font-bold text-foreground">
                                    By Scheme / Type (Col 1)
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Work logs grouped by category
                                </p>
                            </div>
                            <div className="space-y-2.5">
                                {workLogStats.by_work_type.map((item) => {
                                    const pct =
                                        totalWorks > 0
                                            ? Math.round((item.count / totalWorks) * 100)
                                            : 0;
                                    return (
                                        <div key={item.label} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-foreground">
                                                    {item.label}
                                                </span>
                                                <span className="text-muted-foreground font-mono">
                                                    {item.count} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                                <div
                                                    style={{ width: `${pct}%` }}
                                                    className={`h-full rounded-full ${getWorkTypeColor(
                                                        item.label
                                                    )}`}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="border-t border-border pt-4 space-y-2.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-foreground">
                                    Print Completion Rate
                                </span>
                                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                    {printDoneRate}%
                                </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden flex">
                                <div
                                    style={{ width: `${printDoneRate}%` }}
                                    className="h-full bg-emerald-600"
                                />
                                <div
                                    style={{
                                        width: `${
                                            totalPrintQueue > 0 ? 100 - printDoneRate : 0
                                        }%`,
                                    }}
                                    className="h-full bg-amber-500"
                                />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span className="inline-flex items-center gap-1">
                                    <CheckCircle2 className="size-3 text-emerald-600" />
                                    {workLogStats.printed} Printed
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Clock className="size-3 text-amber-500" />
                                    {workLogStats.to_print} To Print
                                </span>
                                <span>{workLogStats.not_queued} Not Queued</span>
                            </div>
                        </div>
                    </div>

                    {/* Survey Type Breakdown */}
                    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                        <div>
                            <h2 className="text-sm font-bold text-foreground">
                                By Survey Type (Col 7)
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Most frequent survey classifications
                            </p>
                        </div>

                        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                            {workLogStats.by_survey_type.map((item) => {
                                const widthPct = Math.round(
                                    (item.count / maxSurveyCount) * 100
                                );
                                return (
                                    <div key={item.label} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-foreground truncate pr-2">
                                                {item.label}
                                            </span>
                                            <span className="font-mono text-muted-foreground shrink-0">
                                                {item.count}
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                style={{ width: `${widthPct}%` }}
                                                className="h-full rounded-full bg-sky-600"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Workspace, Files & Team Stats */}
                    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
                        <div>
                            <h2 className="text-sm font-bold text-foreground">
                                Workspace &amp; Files Summary
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Drive storage, staff accounts, and recent activity
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                                    <FolderOpen className="size-3.5 text-emerald-600" />
                                    <span>Folders</span>
                                </div>
                                <p className="text-lg font-bold text-foreground mt-1">
                                    {workspaceStats.total_folders}
                                </p>
                            </div>

                            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                                    <Share2 className="size-3.5 text-sky-600" />
                                    <span>Shared Files</span>
                                </div>
                                <p className="text-lg font-bold text-foreground mt-1">
                                    {workspaceStats.shared_files}
                                </p>
                            </div>

                            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                                    <Users className="size-3.5 text-indigo-600" />
                                    <span>Staff Accounts</span>
                                </div>
                                <p className="text-lg font-bold text-foreground mt-1">
                                    {workspaceStats.active_employees}
                                    <span className="text-xs font-normal text-muted-foreground">
                                        {' '}
                                        / {workspaceStats.total_employees} active
                                    </span>
                                </p>
                            </div>

                            <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                                    <Activity className="size-3.5 text-amber-600" />
                                    <span>7-Day Actions</span>
                                </div>
                                <p className="text-lg font-bold text-foreground mt-1">
                                    {workspaceStats.recent_activities_7d}
                                </p>
                            </div>
                        </div>

                        <div className="border-t border-border pt-3 space-y-2">
                            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <FileText className="size-3.5 text-muted-foreground" />
                                <span>Top File Types</span>
                            </p>
                            {workspaceStats.top_extensions.length === 0 ? (
                                <p className="text-xs text-muted-foreground italic">
                                    No files uploaded yet.
                                </p>
                            ) : (
                                <div className="space-y-1.5">
                                    {workspaceStats.top_extensions.map((ext) => (
                                        <div
                                            key={ext.ext}
                                            className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-muted/40"
                                        >
                                            <span className="font-mono font-semibold text-foreground">
                                                .{ext.ext}
                                            </span>
                                            <span className="text-muted-foreground">
                                                {ext.count} file{ext.count === 1 ? '' : 's'} ·{' '}
                                                {formatBytes(ext.bytes)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
