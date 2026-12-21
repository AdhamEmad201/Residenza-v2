<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\ModerationStatus;
use App\Enums\PaymentMethod;
use App\Enums\TransactionType;
use App\Models\User;
use App\Modules\Taxonomy\Models\Category;
use App\Modules\Taxonomy\Models\Location;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AutoPublishPermissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\SohagTaxonomySeeder::class);
    }

    public function test_auto_publish_toggle_and_property_creation_behavior(): void
    {
        $admin = User::factory()->admin()->create();
        $companyUser = User::factory()->company('شركة الثقة العقارية')->create();
        $category = Category::where('slug', 'apartment')->firstOrFail();
        $location = Location::where('slug', 'hayy-sharq')->firstOrFail();

        $basePayload = [
            'category_id' => $category->id,
            'location_id' => $location->id,
            'transaction_type' => TransactionType::Sale->value,
            'payment_method' => PaymentMethod::Cash->value,
            'description_ar' => 'تفاصيل شقة مميزة في حي الشرق بمدينة سوهاج.',
            'price_egp' => 1850000,
            'area_sqm' => 135,
            'address_details_ar' => 'حي الشرق - سوهاج',
        ];

        // 1. Default can_auto_publish = false -> goes to pending_review
        Sanctum::actingAs($companyUser);

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.can_auto_publish', false);

        // Non-admin cannot toggle auto-publish
        $this->patchJson("/api/v1/admin/users/{$companyUser->id}/auto-publish", [
            'can_auto_publish' => true,
        ])->assertStatus(403);

        $pendingRes = $this->postJson('/api/v1/portal/properties', array_merge($basePayload, [
            'title_ar' => 'شقة قبل تفعيل النشر المباشر',
            'submit' => true,
        ]));

        $pendingRes->assertStatus(201)
            ->assertJsonPath('data.moderation_status', ModerationStatus::PendingReview->value)
            ->assertJsonPath('data.published_at', null);

        // 2. Admin enables can_auto_publish = true
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/users/{$companyUser->id}/auto-publish", [
            'can_auto_publish' => true,
        ])
            ->assertOk()
            ->assertJsonPath('data.can_auto_publish', true);

        $this->assertTrue((bool) $companyUser->fresh()->can_auto_publish);

        // 3. Trusted user with can_auto_publish = true publishes immediately when submit=true
        Sanctum::actingAs($companyUser->fresh());

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.can_auto_publish', true);

        $publishedRes = $this->postJson('/api/v1/portal/properties', array_merge($basePayload, [
            'title_ar' => 'شقة بعد تفعيل النشر المباشر',
            'submit' => true,
        ]));

        $publishedRes->assertStatus(201)
            ->assertJsonPath('data.moderation_status', ModerationStatus::Approved->value);
        $this->assertNotNull($publishedRes->json('data.published_at'));
        $this->assertNotNull($publishedRes->json('data.reviewed_at'));

        // 4. Explicit draft (submit=false) STILL saves as draft even when can_auto_publish=true
        $draftRes = $this->postJson('/api/v1/portal/properties', array_merge($basePayload, [
            'title_ar' => 'مسودة شقة رغم تفعيل النشر المباشر',
            'submit' => false,
        ]));

        $draftRes->assertStatus(201)
            ->assertJsonPath('data.moderation_status', ModerationStatus::Draft->value)
            ->assertJsonPath('data.published_at', null);
    }
}
