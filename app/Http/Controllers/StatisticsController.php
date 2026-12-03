<?php

namespace App\Http\Controllers;

use App\Models\Activity;
use App\Models\File;
use App\Models\FileShare;
use App\Models\Folder;
use App\Models\User;
use App\Models\WorkLog;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class StatisticsController extends Controller
{
    /**
     * Display the Statistics & Analytics page for Work Logs, Print Queue, and Files.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $isAdmin = (bool) $user?->isAdmin();

        $workLogsStats = $this->buildWorkLogsStats();
        $workspaceStats = $this->buildWorkspaceStats($isAdmin);

        return Inertia::render('statistics', [
            'workLogStats' => $workLogsStats,
            'workspaceStats' => $workspaceStats,
        ]);
    }

    /**
     * Gather aggregated Work Log and Print Queue statistics.
     *
     * @return array<string, mixed>
     */
    protected function buildWorkLogsStats(): array
    {
        if (! Schema::hasTable('work_logs')) {
            return [
                'total' => 0,
                'completed' => 0,
                'in_progress' => 0,
                'pending' => 0,
                'completion_rate' => 0,
                'dlsd_yes' => 0,
                'dlsd_no' => 0,
                'to_print' => 0,
                'printed' => 0,
                'not_queued' => 0,
                'by_work_type' => collect(WorkLog::WORK_TYPES)->map(fn (string $type): array => [
                    'label' => $type,
                    'count' => 0,
                ])->values()->all(),
                'by_progress_status' => collect(WorkLog::PROGRESS_STATUSES)->map(fn (string $status): array => [
                    'label' => $status,
                    'count' => 0,
                ])->values()->all(),
                'by_survey_type' => collect(WorkLog::SURVEY_TYPES)->map(fn (string $survey): array => [
                    'label' => $survey,
                    'count' => 0,
                ])->values()->all(),
                'monthly_trend' => $this->emptyMonthlyTrend(),
            ];
        }

        $logs = WorkLog::query()
            ->select([
                'id',
                'work_type',
                'progress_status',
                'plan_completed',
                'survey_type',
                'dlsd_downloaded',
                'print_status',
                'date_printed',
                'created_at',
            ])
            ->get();

        $total = $logs->count();
        $completed = $logs->filter(fn (WorkLog $l): bool => strcasecmp($l->progress_status, 'Complete') === 0)->count();
        $inProgress = $logs->filter(fn (WorkLog $l): bool => strcasecmp($l->progress_status, 'In progress') === 0)->count();
        $pending = $logs->filter(fn (WorkLog $l): bool => strcasecmp($l->progress_status, 'pending') === 0)->count();
        $dlsdYes = $logs->filter(fn (WorkLog $l): bool => strcasecmp($l->dlsd_downloaded, 'Yes') === 0)->count();
        $dlsdNo = $total - $dlsdYes;
        $toPrint = $logs->where('print_status', 'TO PRINT')->count();
        $printed = $logs->where('print_status', 'PRINTED')->count();
        $notQueued = $logs->whereNull('print_status')->count();

        $byWorkType = collect(WorkLog::WORK_TYPES)->map(fn (string $type): array => [
            'label' => $type,
            'count' => $logs->where('work_type', $type)->count(),
        ])->values()->all();

        $byProgressStatus = collect(WorkLog::PROGRESS_STATUSES)->map(fn (string $status): array => [
            'label' => $status,
            'count' => $logs->filter(fn (WorkLog $l): bool => strcasecmp($l->progress_status, $status) === 0)->count(),
        ])->values()->all();

        $bySurveyType = collect(WorkLog::SURVEY_TYPES)->map(fn (string $survey): array => [
            'label' => $survey,
            'count' => $logs->where('survey_type', $survey)->count(),
        ])->sortByDesc('count')->values()->all();

        $monthlyTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->subMonths($i);
            $monthKey = $month->format('Y-m');

            $createdInMonth = $logs->filter(
                fn (WorkLog $l): bool => $l->created_at?->format('Y-m') === $monthKey
            )->count();

            $completedInMonth = $logs->filter(
                fn (WorkLog $l): bool => $l->plan_completed?->format('Y-m') === $monthKey
            )->count();

            $printedInMonth = $logs->filter(
                fn (WorkLog $l): bool => $l->date_printed?->format('Y-m') === $monthKey
            )->count();

            $monthlyTrend[] = [
                'month' => $month->format('M Y'),
                'short' => $month->format('M'),
                'created' => $createdInMonth,
                'completed' => $completedInMonth,
                'printed' => $printedInMonth,
            ];
        }

        return [
            'total' => $total,
            'completed' => $completed,
            'in_progress' => $inProgress,
            'pending' => $pending,
            'completion_rate' => $total > 0 ? (int) round(($completed / $total) * 100) : 0,
            'dlsd_yes' => $dlsdYes,
            'dlsd_no' => $dlsdNo,
            'to_print' => $toPrint,
            'printed' => $printed,
            'not_queued' => $notQueued,
            'by_work_type' => $byWorkType,
            'by_progress_status' => $byProgressStatus,
            'by_survey_type' => $bySurveyType,
            'monthly_trend' => $monthlyTrend,
        ];
    }

    /**
     * Build an empty 6-month trend array when work_logs table is not yet created.
     *
     * @return array<int, array<string, int|string>>
     */
    protected function emptyMonthlyTrend(): array
    {
        $trend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = Carbon::now()->subMonths($i);
            $trend[] = [
                'month' => $month->format('M Y'),
                'short' => $month->format('M'),
                'created' => 0,
                'completed' => 0,
                'printed' => 0,
            ];
        }

        return $trend;
    }

    /**
     * Gather Drive files, folders, storage, and team statistics.
     *
     * @return array<string, mixed>
     */
    protected function buildWorkspaceStats(bool $isAdmin): array
    {
        $allLockedFolderIds = Folder::allLockedFolderIds();
        $lockedFolderIdsForEmployee = $isAdmin ? [] : $allLockedFolderIds;

        $filesBaseQuery = File::where('is_trashed', false);
        if (! $isAdmin) {
            $filesBaseQuery->where('is_locked', false);
            if ($lockedFolderIdsForEmployee !== []) {
                $filesBaseQuery->where(function ($q) use ($lockedFolderIdsForEmployee) {
                    $q->whereNull('folder_id')->orWhereNotIn('folder_id', $lockedFolderIdsForEmployee);
                });
            }
        }

        $totalFiles = (clone $filesBaseQuery)->count();
        $totalFolders = Folder::where('is_trashed', false)->count();
        $totalStorageBytes = (int) (clone $filesBaseQuery)->sum('size_bytes');
        $sharedFiles = FileShare::where('shareable_type', File::class)->count();
        $trashedFiles = File::where('is_trashed', true)->count();

        $totalEmployees = User::where('role', '!=', 'admin')->count();
        $activeEmployees = User::where('role', '!=', 'admin')->where('is_active', true)->count();
        $recentActivities7d = Activity::where('created_at', '>=', Carbon::now()->subDays(7))->count();

        $topExtensions = (clone $filesBaseQuery)
            ->selectRaw("COALESCE(NULLIF(UPPER(extension), ''), 'OTHER') as ext, COUNT(*) as count, COALESCE(SUM(size_bytes), 0) as bytes")
            ->groupBy('ext')
            ->orderByDesc('count')
            ->take(6)
            ->get()
            ->map(fn ($row): array => [
                'ext' => (string) $row->ext,
                'count' => (int) $row->count,
                'bytes' => (int) $row->bytes,
            ])
            ->values()
            ->all();

        return [
            'total_files' => $totalFiles,
            'total_folders' => $totalFolders,
            'total_storage_bytes' => $totalStorageBytes,
            'shared_files' => $sharedFiles,
            'trashed_files' => $trashedFiles,
            'total_employees' => $totalEmployees,
            'active_employees' => $activeEmployees,
            'recent_activities_7d' => $recentActivities7d,
            'top_extensions' => $topExtensions,
        ];
    }
}
