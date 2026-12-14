<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\AccountType;
use App\Enums\ModerationStatus;
use App\Enums\PaymentMethod;
use App\Enums\TransactionType;
use App\Enums\UserRole;
use App\Models\User;
use App\Modules\Admin\Services\PlatformPublisherConfig;
use App\Modules\Property\Models\Property;
use App\Modules\Taxonomy\Models\Category;
use App\Modules\Taxonomy\Models\Location;
use Database\Seeders\SohagTaxonomySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DualMonetizationTest extends TestCase
{
    use RefreshDatabase;

    private Category $category;

    private Location $location;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(SohagTaxonomySeeder::class);
        $this->category = Category::query()->firstOrFail();
        $this->location = Location::query()->where('type', 'city')->firstOrFail();
    }

    public function test_admin_can_update_monetization_settings_and_non_admin_is_blocked(): void
    {
        $owner = User::factory()->create([
            'role' => UserRole::User,
            'account_type' => AccountType::Individual,
        ]);
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($owner);
        $this->getJson('/api/v1/admin/monetization-settings')->assertStatus(403);
        $this->putJson('/api/v1/admin/monetization-settings', ['direct_listing_fee' => 300])->assertStatus(403);

        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/admin/monetization-settings')
            ->assertOk()
            ->assertJsonPath('data.individual.default_commission_rate', 2)
            ->assertJsonPath('data.individual.direct_listing_fee', 200)
            ->assertJsonPath('data.founding_partner.total_slots', 10);

        $this->putJson('/api/v1/admin/monetization-settings', [
            'default_commission_rate' => 2.5,
            'direct_listing_fee' => 250,
            'direct_listing_duration_days' => 60,
            'founding_partner_total_slots' => 12,
            'plans' => [
                [
                    'code' => 'starter',
                    'monthly_price' => 500,
                    'max_properties' => 20,
                ],
            ],
        ])
            ->assertOk()
            ->assertJsonPath('data.individual.default_commission_rate', 2.5)
            ->assertJsonPath('data.individual.direct_listing_fee', 250)
            ->assertJsonPath('data.individual.direct_listing_duration_days', 60)
            ->assertJsonPath('data.founding_partner.total_slots', 12);

        $this->getJson('/api/v1/monetization-settings')
            ->assertOk()
            ->assertJsonPath('data.individual.direct_listing_fee', 250)
            ->assertJsonPath('data.plans.0.monthly_price', 500)
            ->assertJsonPath('data.plans.0.max_properties', 20);
    }

    public function test_individual_commission_listing_strictly_masks_owner_contact_on_public_api(): void
    {
        $owner = User::factory()->create([
            'name' => 'أحمد المالك الشخصي',
            'phone' => '01098765432',
            'whatsapp_number' => '01098765432',
            'role' => UserRole::User,
            'account_type' => AccountType::Individual,
        ]);
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($owner);

        // Must reject if commission_agreed is explicitly false
        $this->postJson('/api/v1/portal/properties', $this->basePayload([
            'listing_monetization_type' => 'individual_commission',
            'commission_agreed' => false,
            'contact_phone' => '01098765432',
            'contact_whatsapp' => '01098765432',
        ]))->assertStatus(422);

        // Create with commission agreed
        $createRes = $this->postJson('/api/v1/portal/properties', $this->basePayload([
            'listing_monetization_type' => 'individual_commission',
            'commission_agreed' => true,
            'contact_phone' => '01098765432',
            'contact_whatsapp' => '01098765432',
        ]))->assertStatus(201);

        $propertyId = (int) $createRes->json('data.id');
        $slug = (string) $createRes->json('data.slug');

        $this->assertSame('individual_commission', $createRes->json('data.listing_monetization_type'));
        $this->assertEquals(2.0, $createRes->json('data.agreed_commission_rate'));
        $this->assertSame('not_required', $createRes->json('data.payment_status'));

        // Approve property so it becomes visible on public API
        $property = Property::query()->findOrFail($propertyId);
        $property->moderation_status = ModerationStatus::Approved;
        $property->published_at = now();
        $property->save();

        // Public API MUST mask owner's personal phone, WhatsApp, and name
        $platform = PlatformPublisherConfig::get();
        $publicRes = $this->getJson("/api/v1/properties/{$slug}")->assertOk();
        $publicRes
            ->assertJsonPath('data.is_contact_masked', true)
            ->assertJsonPath('data.contact_phone', $platform['phone'])
            ->assertJsonPath('data.contact_whatsapp', $platform['whatsapp'])
            ->assertJsonPath('data.publisher_name', $platform['name'])
            ->assertJsonPath('data.owner_display.name', $platform['name']);

        $this->assertStringNotContainsString('01098765432', (string) $publicRes->getContent());
        $this->assertStringNotContainsString('أحمد المالك الشخصي', (string) $publicRes->getContent());

        // Admin API MUST still expose the real owner contact and agreed commission rate
        Sanctum::actingAs($admin);
        $this->getJson("/api/v1/admin/properties/{$propertyId}")
            ->assertOk()
            ->assertJsonPath('data.contact_phone', '01098765432')
            ->assertJsonPath('data.agreed_commission_rate', 2);
    }

    public function test_individual_paid_listing_starts_pending_payment_and_admin_can_approve(): void
    {
        $owner = User::factory()->create([
            'phone' => '01122334455',
            'whatsapp_number' => '01122334455',
            'role' => UserRole::User,
            'account_type' => AccountType::Individual,
        ]);
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($owner);
        $createRes = $this->postJson('/api/v1/portal/properties', $this->basePayload([
            'listing_monetization_type' => 'individual_paid',
            'contact_phone' => '01122334455',
            'contact_whatsapp' => '01122334455',
        ]))->assertStatus(201);

        $propertyId = (int) $createRes->json('data.id');
        $slug = (string) $createRes->json('data.slug');

        $this->assertSame('individual_paid', $createRes->json('data.listing_monetization_type'));
        $this->assertSame('pending_payment', $createRes->json('data.payment_status'));

        // Admin confirms payment & activates listing
        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/admin/properties/{$propertyId}/approve-payment")
            ->assertOk()
            ->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.moderation_status', 'approved');

        $property = Property::query()->findOrFail($propertyId);
        $this->assertNotNull($property->expires_at);

        // Public API exposes owner's personal contact for individual_paid listing
        $this->getJson("/api/v1/properties/{$slug}")
            ->assertOk()
            ->assertJsonPath('data.is_contact_masked', false)
            ->assertJsonPath('data.contact_phone', '01122334455')
            ->assertJsonPath('data.contact_whatsapp', '01122334455');
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function basePayload(array $overrides = []): array
    {
        return array_merge([
            'category_id' => $this->category->id,
            'location_id' => $this->location->id,
            'transaction_type' => TransactionType::Sale->value,
            'payment_method' => PaymentMethod::Cash->value,
            'title_ar' => 'شقة سوبر لوكس للبيع في حي الشرق سوهاج',
            'description_ar' => 'شقة مميزة بمساحة واسعة وتشطيب حديث في موقع حيوي بمدينة سوهاج.',
            'price_egp' => 1850000,
            'area_sqm' => 155,
            'bedrooms' => 3,
            'bathrooms' => 2,
            'address_details_ar' => 'شارع الجمهورية بجوار المحافظة',
            'submit' => true,
        ], $overrides);
    }
}
