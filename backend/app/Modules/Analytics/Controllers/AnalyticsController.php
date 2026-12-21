<?php

declare(strict_types=1);

namespace App\Modules\Analytics\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Analytics\Models\PageVisit;
use App\Support\ApiResponse;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AnalyticsController extends Controller
{
    private const BOT_PATTERNS = [
        'bot',
        'crawler',
        'spider',
        'googlebot',
        'bingbot',
        'yandex',
        'baiduspider',
        'duckduckbot',
        'slurp',
        'facebookexternalhit',
        'twitterbot',
        'linkedinbot',
        'curl/',
        'wget',
        'python-requests',
        'lighthouse',
        'headlesschrome',
        'puppeteer',
        'playwright',
        'pingdom',
        'uptimerobot',
        'semrush',
        'ahrefs',
        'gtmetrix',
        'pagespeed',
    ];

    public function track(Request $request): HttpResponse
    {
        $userAgent = (string) ($request->userAgent() ?? '');
        if ($this->isBotUserAgent($userAgent)) {
            return response()->noContent();
        }

        $rawPath = trim((string) $request->input('path', ''));
        $visitorId = trim((string) $request->input('visitor_id', ''));

        if ($rawPath === '' || $visitorId === '' || strlen($visitorId) > 64) {
            return response()->noContent();
        }

        $path = $this->normalizePath($rawPath);
        if ($this->shouldIgnorePath($path)) {
            return response()->noContent();
        }

        $referrerSource = $this->normalizeReferrerSource(
            (string) $request->input('referrer', ''),
            (string) $request->getHost()
        );

        $inputDevice = strtolower(trim((string) $request->input('device_type', '')));
        $deviceType = in_array($inputDevice, ['mobile', 'desktop', 'tablet'], true)
            ? $inputDevice
            : $this->detectDeviceType($userAgent);

        $ip = $request->ip();
        $ipHash = $ip ? hash('sha256', $ip.'|'.(string) config('app.key')) : null;

        $userId = $request->user('sanctum')?->id;

        PageVisit::create([
            'visitor_id' => $visitorId,
            'user_id' => $userId,
            'path' => $path,
            'referrer_source' => $referrerSource,
            'device_type' => $deviceType,
            'ip_hash' => $ipHash,
            'user_agent' => $userAgent !== '' ? Str::limit($userAgent, 500, '') : null,
            'created_at' => now(),
        ]);

        return response()->noContent();
    }

    public function summary(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'start_date' => ['nullable', 'date_format:Y-m-d'],
            'end_date' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $tz = 'Africa/Cairo';

        $endCairo = isset($validated['end_date'])
            ? Carbon::createFromFormat('Y-m-d', $validated['end_date'], $tz)->endOfDay()
            : now($tz)->endOfDay();

        $startCairo = isset($validated['start_date'])
            ? Carbon::createFromFormat('Y-m-d', $validated['start_date'], $tz)->startOfDay()
            : $endCairo->copy()->subDays(29)->startOfDay();

        if ($startCairo->greaterThan($endCairo)) {
            [$startCairo, $endCairo] = [$endCairo->copy()->startOfDay(), $startCairo->copy()->endOfDay()];
        }

        // Cap max range to 366 days to keep daily_series bounded
        if ($startCairo->diffInDays($endCairo) > 366) {
            $startCairo = $endCairo->copy()->subDays(365)->startOfDay();
        }

        $startUtc = $startCairo->copy()->utc();
        $endUtc = $endCairo->copy()->utc();

        $baseQuery = PageVisit::query()->whereBetween('created_at', [$startUtc, $endUtc]);

        $totalPageViews = (clone $baseQuery)->count();
        $uniqueVisitors = (clone $baseQuery)->distinct('visitor_id')->count('visitor_id');
        $loggedInVisitors = (clone $baseQuery)
            ->whereNotNull('user_id')
            ->distinct('visitor_id')
            ->count('visitor_id');
        $anonymousVisitors = max(0, $uniqueVisitors - $loggedInVisitors);

        // Daily series bucketed in Africa/Cairo timezone
        $dailyBuckets = [];
        foreach (CarbonPeriod::create($startCairo->copy()->startOfDay(), $endCairo->copy()->startOfDay()) as $day) {
            $dailyBuckets[$day->toDateString()] = [
                'page_views' => 0,
                'visitors' => [],
            ];
        }

        (clone $baseQuery)
            ->select(['visitor_id', 'created_at'])
            ->cursor()
            ->each(function ($visit) use (&$dailyBuckets, $tz): void {
                $cairoDate = $visit->created_at
                    ? Carbon::parse($visit->created_at)->setTimezone($tz)->toDateString()
                    : null;
                if ($cairoDate !== null && isset($dailyBuckets[$cairoDate])) {
                    $dailyBuckets[$cairoDate]['page_views']++;
                    $dailyBuckets[$cairoDate]['visitors'][$visit->visitor_id] = true;
                }
            });

        $dailySeries = [];
        foreach ($dailyBuckets as $dateKey => $bucket) {
            $dailySeries[] = [
                'date' => $dateKey,
                'unique_visitors' => count($bucket['visitors']),
                'page_views' => $bucket['page_views'],
            ];
        }

        // Top 10 pages
        $topPages = (clone $baseQuery)
            ->selectRaw('path, COUNT(*) as page_views, COUNT(DISTINCT visitor_id) as unique_visitors')
            ->groupBy('path')
            ->orderByDesc('page_views')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'path' => (string) $row->path,
                'page_views' => (int) $row->page_views,
                'unique_visitors' => (int) $row->unique_visitors,
            ])
            ->values();

        // Traffic sources
        $trafficSources = (clone $baseQuery)
            ->selectRaw("COALESCE(referrer_source, 'direct') as source, COUNT(*) as page_views, COUNT(DISTINCT visitor_id) as unique_visitors")
            ->groupBy(DB::raw("COALESCE(referrer_source, 'direct')"))
            ->orderByDesc('page_views')
            ->limit(12)
            ->get()
            ->map(fn ($row) => [
                'source' => (string) $row->source,
                'page_views' => (int) $row->page_views,
                'unique_visitors' => (int) $row->unique_visitors,
            ])
            ->values();

        // Device breakdown
        $deviceRaw = (clone $baseQuery)
            ->selectRaw('device_type, COUNT(*) as page_views')
            ->groupBy('device_type')
            ->pluck('page_views', 'device_type');

        $deviceBreakdown = [
            'mobile' => (int) ($deviceRaw['mobile'] ?? 0),
            'desktop' => (int) ($deviceRaw['desktop'] ?? 0),
            'tablet' => (int) ($deviceRaw['tablet'] ?? 0),
        ];

        return ApiResponse::success([
            'range' => [
                'start_date' => $startCairo->toDateString(),
                'end_date' => $endCairo->toDateString(),
            ],
            'total_page_views' => $totalPageViews,
            'unique_visitors' => $uniqueVisitors,
            'logged_in_visitors' => $loggedInVisitors,
            'anonymous_visitors' => $anonymousVisitors,
            'daily_series' => $dailySeries,
            'top_pages' => $topPages,
            'traffic_sources' => $trafficSources,
            'device_breakdown' => $deviceBreakdown,
        ], 'تم جلب ملخص الزيارات والترافيك بنجاح');
    }

    private function isBotUserAgent(string $userAgent): bool
    {
        if ($userAgent === '') {
            return false;
        }

        $lower = strtolower($userAgent);
        foreach (self::BOT_PATTERNS as $pattern) {
            if (str_contains($lower, $pattern)) {
                return true;
            }
        }

        return false;
    }

    private function normalizePath(string $rawPath): string
    {
        $path = parse_url($rawPath, PHP_URL_PATH);
        $clean = is_string($path) && $path !== '' ? $path : '/';
        if (! str_starts_with($clean, '/')) {
            $clean = '/'.$clean;
        }
        if ($clean !== '/' && str_ends_with($clean, '/')) {
            $clean = rtrim($clean, '/');
        }

        return Str::limit($clean, 255, '');
    }

    private function shouldIgnorePath(string $path): bool
    {
        return $path === '/admin'
            || str_starts_with($path, '/admin/')
            || str_starts_with($path, '/api/')
            || str_starts_with($path, '/_next/');
    }

    private function normalizeReferrerSource(string $referrer, string $currentHost): string
    {
        $referrer = trim($referrer);
        if ($referrer === '') {
            return 'direct';
        }

        $host = parse_url($referrer, PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            return 'direct';
        }

        $host = strtolower(preg_replace('/^www\./i', '', $host) ?? $host);
        $cleanCurrent = strtolower(preg_replace('/^www\./i', '', $currentHost) ?? $currentHost);

        if (
            $host === $cleanCurrent
            || str_ends_with($host, 'residenza.company')
            || in_array($host, ['localhost', '127.0.0.1'], true)
        ) {
            return 'direct';
        }

        if (str_contains($host, 'facebook.com') || str_contains($host, 'fb.com') || str_contains($host, 'fb.me')) {
            return 'facebook';
        }
        if (str_contains($host, 'instagram.com')) {
            return 'instagram';
        }
        if (str_contains($host, 'google.')) {
            return 'google';
        }
        if (str_contains($host, 'whatsapp.com') || $host === 'wa.me') {
            return 'whatsapp';
        }
        if ($host === 't.co' || str_contains($host, 'twitter.com') || $host === 'x.com') {
            return 'x';
        }
        if (str_contains($host, 'youtube.com') || $host === 'youtu.be') {
            return 'youtube';
        }
        if (str_contains($host, 'tiktok.com')) {
            return 'tiktok';
        }
        if (str_contains($host, 'linkedin.com') || $host === 'lnkd.in') {
            return 'linkedin';
        }
        if (str_contains($host, 'bing.com')) {
            return 'bing';
        }

        return Str::limit($host, 120, '');
    }

    private function detectDeviceType(string $userAgent): string
    {
        $lower = strtolower($userAgent);
        if ($lower === '') {
            return 'desktop';
        }

        if (preg_match('/ipad|tablet|playbook|silk|kindle/i', $lower)) {
            return 'tablet';
        }

        if (preg_match('/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i', $lower)) {
            return 'mobile';
        }

        return 'desktop';
    }
}
