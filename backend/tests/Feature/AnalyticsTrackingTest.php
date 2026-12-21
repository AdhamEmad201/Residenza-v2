<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Analytics\Models\PageVisit;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AnalyticsTrackingTest extends TestCase
{
    use RefreshDatabase;

    public function test_anonymous_and_authenticated_tracking_and_bot_filtering(): void
    {
        // 1. Anonymous visitor from stateful frontend Origin/Referer without CSRF token tracked cleanly with 204
        $this->withHeaders([
            'Origin' => 'http://localhost:3000',
            'Referer' => 'http://localhost:3000/',
            'User-Agent' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148',
        ])
            ->postJson('/api/v1/analytics/track', [
                'visitor_id' => 'anon-visitor-1',
                'path' => '/properties/res-2026-0001?ref=fb',
                'referrer' => 'https://m.facebook.com/share/123',
                'device_type' => 'mobile',
            ])
            ->assertNoContent();

        $this->assertDatabaseHas('page_visits', [
            'visitor_id' => 'anon-visitor-1',
            'user_id' => null,
            'path' => '/properties/res-2026-0001',
            'referrer_source' => 'facebook',
            'device_type' => 'mobile',
        ]);

        // 2. Bot user-agent ignored
        $this->withHeader('User-Agent', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
            ->postJson('/api/v1/analytics/track', [
                'visitor_id' => 'bot-visitor',
                'path' => '/',
            ])
            ->assertNoContent();

        $this->assertDatabaseMissing('page_visits', [
            'visitor_id' => 'bot-visitor',
        ]);

        // 3. /admin/* paths ignored
        $this->withHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0')
            ->postJson('/api/v1/analytics/track', [
                'visitor_id' => 'admin-path-visitor',
                'path' => '/admin/analytics',
            ])
            ->assertNoContent();

        $this->assertDatabaseMissing('page_visits', [
            'visitor_id' => 'admin-path-visitor',
        ]);

        // 4. Authenticated visitor attaches user_id
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->withHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0')
            ->postJson('/api/v1/analytics/track', [
                'visitor_id' => 'auth-visitor-1',
                'path' => '/projects/compound-test',
                'referrer' => 'https://www.google.com/search?q=residenza',
                'device_type' => 'desktop',
            ])
            ->assertNoContent();

        $this->assertDatabaseHas('page_visits', [
            'visitor_id' => 'auth-visitor-1',
            'user_id' => $user->id,
            'path' => '/projects/compound-test',
            'referrer_source' => 'google',
            'device_type' => 'desktop',
        ]);
    }

    public function test_admin_analytics_summary_aggregates_and_filters_by_date_range(): void
    {
        $regularUser = User::factory()->create();
        $admin = User::factory()->admin()->create();

        // Non-admin blocked
        Sanctum::actingAs($regularUser);
        $this->getJson('/api/v1/admin/analytics/summary')->assertStatus(403);

        // Seed visits across dates
        PageVisit::create([
            'visitor_id' => 'v-old',
            'user_id' => null,
            'path' => '/',
            'referrer_source' => 'direct',
            'device_type' => 'desktop',
            'created_at' => Carbon::parse('2026-10-01 12:00:00'),
        ]);

        PageVisit::create([
            'visitor_id' => 'v-1',
            'user_id' => null,
            'path' => '/',
            'referrer_source' => 'facebook',
            'device_type' => 'mobile',
            'created_at' => Carbon::parse('2026-12-19 10:00:00'),
        ]);

        PageVisit::create([
            'visitor_id' => 'v-1',
            'user_id' => null,
            'path' => '/properties/villa-1',
            'referrer_source' => 'direct',
            'device_type' => 'mobile',
            'created_at' => Carbon::parse('2026-12-19 10:05:00'),
        ]);

        PageVisit::create([
            'visitor_id' => 'v-2',
            'user_id' => $regularUser->id,
            'path' => '/',
            'referrer_source' => 'google',
            'device_type' => 'desktop',
            'created_at' => Carbon::parse('2026-12-20 14:00:00'),
        ]);

        Sanctum::actingAs($admin);

        $res = $this->getJson('/api/v1/admin/analytics/summary?start_date=2026-12-19&end_date=2026-12-20');

        $res->assertOk()
            ->assertJsonPath('data.total_page_views', 3)
            ->assertJsonPath('data.unique_visitors', 2)
            ->assertJsonPath('data.logged_in_visitors', 1)
            ->assertJsonPath('data.anonymous_visitors', 1)
            ->assertJsonPath('data.device_breakdown.mobile', 2)
            ->assertJsonPath('data.device_breakdown.desktop', 1)
            ->assertJsonPath('data.device_breakdown.tablet', 0)
            ->assertJsonPath('data.top_pages.0.path', '/')
            ->assertJsonPath('data.top_pages.0.page_views', 2);

        $daily = $res->json('data.daily_series');
        $this->assertCount(2, $daily);
        $this->assertSame('2026-12-19', $daily[0]['date']);
        $this->assertSame(2, $daily[0]['page_views']);
        $this->assertSame(1, $daily[0]['unique_visitors']);
        $this->assertSame('2026-12-20', $daily[1]['date']);
        $this->assertSame(1, $daily[1]['page_views']);
        $this->assertSame(1, $daily[1]['unique_visitors']);
    }
}
