<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\AvailabilityStatus;
use App\Enums\FinishingType;
use App\Enums\ModerationStatus;
use App\Enums\PaymentMethod;
use App\Enums\PropertyType;
use App\Enums\TransactionType;
use App\Enums\UserStatus;
use App\Models\User;
use App\Modules\Company\Models\Company;
use App\Modules\Media\Models\PropertyDocument;
use App\Modules\Media\Models\PropertyImage;
use App\Modules\Property\Models\Property;
use App\Modules\Taxonomy\Models\Category;
use App\Modules\Taxonomy\Models\Location;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class PublicTaxonomyAndMarketplaceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\SohagTaxonomySeeder::class);
    }

    public function test_public_categories_endpoint_returns_active_two_tier_tree_and_filters(): void
    {
        $inactive = Category::create([
            'parent_id' => null,
            'property_type' => PropertyType::Residential,
            'name_ar' => 'تصنيف معطل',
            'slug' => 'inactive-cat',
            'is_active' => false,
            'sort_order' => 99,
        ]);

        $res = $this->getJson('/api/v1/categories');
        $res->assertOk()
            ->assertJsonPath('success', true);

        $slugs = collect($res->json('data'))->pluck('slug')->all();
        $this->assertContains('apartment', $slugs);
        $this->assertNotContains($inactive->slug, $slugs);

        $filtered = $this->getJson('/api/v1/categories?property_type=commercial&flat=1');
        $filtered->assertOk();
        foreach ($filtered->json('data') as $cat) {
            $this->assertSame('commercial', $cat['property_type']);
        }
    }

    public function test_public_locations_endpoint_returns_active_sohag_tree_and_filters(): void
    {
        $res = $this->getJson('/api/v1/locations');
        $res->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.0.slug', 'sohag-governorate');

        $flat = $this->getJson('/api/v1/locations?type=city&flat=1');
        $flat->assertOk();
        $citySlugs = collect($flat->json('data'))->pluck('slug')->all();
        $this->assertContains('sohag-city', $citySlugs);
        $this->assertContains('new-sohag', $citySlugs);
    }

    public function test_public_marketplace_enforces_visibility_predicate_and_strips_private_fields(): void
    {
        $activeUser = User::factory()->create(['status' => UserStatus::Active]);
        $suspendedUser = User::factory()->suspended()->create();
        $category = Category::where('slug', 'apartment')->firstOrFail();
        $location = Location::where('slug', 'hayy-sharq')->firstOrFail();

        $visible = $this->createProperty($activeUser, $category, $location, [
            'title_ar' => 'شقة سوبر لوكس بحي الشرق',
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
            'rejection_reason' => 'Old note that must never leak',
        ]);

        PropertyImage::create([
            'property_id' => $visible->id,
            'disk' => 'public',
            'file_path' => 'properties/1/test.jpg',
            'mime_type' => 'image/jpeg',
            'file_size_bytes' => 102400,
            'is_primary' => true,
            'sort_order' => 0,
        ]);

        PropertyDocument::create([
            'property_id' => $visible->id,
            'uploaded_by' => $activeUser->id,
            'document_type' => 'ownership_proof',
            'disk' => 'private',
            'file_path' => 'property_documents/1/secret.pdf',
            'original_name' => 'secret-deed.pdf',
            'mime_type' => 'application/pdf',
            'file_size_bytes' => 204800,
        ]);

        // Non-visible listings: pending_review, sold, hidden, future published_at, soft-deleted, suspended owner
        $pending = $this->createProperty($activeUser, $category, $location, [
            'moderation_status' => ModerationStatus::PendingReview,
            'published_at' => null,
        ]);
        $sold = $this->createProperty($activeUser, $category, $location, [
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Sold,
            'published_at' => now()->subHour(),
        ]);
        $hidden = $this->createProperty($activeUser, $category, $location, [
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Hidden,
            'published_at' => now()->subHour(),
        ]);
        $future = $this->createProperty($activeUser, $category, $location, [
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->addDay(),
        ]);
        $deleted = $this->createProperty($activeUser, $category, $location, [
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
        ]);
        $deleted->delete();
        $suspendedProp = $this->createProperty($suspendedUser, $category, $location, [
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
        ]);

        $indexRes = $this->getJson('/api/v1/properties');
        $indexRes->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $visible->id);

        $item = $indexRes->json('data.0');
        $this->assertArrayNotHasKey('user_id', $item);
        $this->assertArrayNotHasKey('reviewed_by', $item);
        $this->assertArrayNotHasKey('reviewed_at', $item);
        $this->assertArrayNotHasKey('rejection_reason', $item);
        $this->assertArrayNotHasKey('moderation_status', $item);
        $this->assertArrayNotHasKey('moderation_logs', $item);
        $this->assertArrayNotHasKey('documents', $item);
        $this->assertArrayHasKey('owner_display', $item);

        // Show endpoint returns 200 for visible, 404 for hidden/pending/suspended
        $this->getJson("/api/v1/properties/{$visible->slug}")
            ->assertOk()
            ->assertJsonPath('data.slug', $visible->slug);

        foreach ([$pending, $sold, $hidden, $future, $deleted, $suspendedProp] as $nonVisible) {
            $this->getJson("/api/v1/properties/{$nonVisible->slug}")
                ->assertStatus(404);
        }
    }

    public function test_public_marketplace_supports_hierarchy_filters_search_and_sorting(): void
    {
        $owner = User::factory()->create(['status' => UserStatus::Active]);
        $aptCategory = Category::where('slug', 'apartment')->firstOrFail();
        $shopCategory = Category::where('slug', 'commercial-shop')->firstOrFail();

        $sohagCity = Location::where('slug', 'sohag-city')->firstOrFail();
        $hayySharq = Location::where('slug', 'hayy-sharq')->firstOrFail();
        $newSohag = Location::where('slug', 'new-sohag')->firstOrFail();

        $p1 = $this->createProperty($owner, $aptCategory, $hayySharq, [
            'title_ar' => 'شقة فاخرة بالجمهورية',
            'price_egp' => 1500000,
            'area_sqm' => 140,
            'bedrooms' => 3,
            'finishing_type' => FinishingType::SuperLux,
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHours(2),
        ]);

        $p2 = $this->createProperty($owner, $shopCategory, $newSohag, [
            'title_ar' => 'محل تجاري بسوهاج الجديدة',
            'price_egp' => 3000000,
            'area_sqm' => 80,
            'bedrooms' => null,
            'finishing_type' => FinishingType::CoreAndShell,
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
        ]);

        // Descendant expansion: filtering by sohag-city includes hayy-sharq
        $locRes = $this->getJson("/api/v1/properties?location_id={$sohagCity->id}");
        $locRes->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $p1->id);

        // Search & property_type filter
        $qRes = $this->getJson('/api/v1/properties?property_type=commercial&q=تجاري');
        $qRes->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.id', $p2->id);

        // Sorting
        $sortAsc = $this->getJson('/api/v1/properties?sort=price_asc');
        $sortAsc->assertOk();
        $this->assertSame([$p1->id, $p2->id], collect($sortAsc->json('data'))->pluck('id')->all());

        $sortDesc = $this->getJson('/api/v1/properties?sort=price_desc');
        $sortDesc->assertOk();
        $this->assertSame([$p2->id, $p1->id], collect($sortDesc->json('data'))->pluck('id')->all());
    }

    public function test_map_pins_endpoint_and_coordinates_validation_with_cache_invalidation(): void
    {
        $owner = User::factory()->company()->create(['status' => UserStatus::Active]);
        $admin = User::factory()->admin()->create(['status' => UserStatus::Active]);
        $category = Category::where('slug', 'apartment')->firstOrFail();
        $location = Location::where('slug', 'hayy-sharq')->firstOrFail();

        $company = new Company([
            'name' => 'شركة سوهاج العقارية',
            'slug' => 'sohag-realty',
        ]);
        $company->user_id = $owner->id;
        $company->is_verified = true;
        $company->save();

        // 1. Approved + Available with coordinates -> included in map-pins
        $withCoords = $this->createProperty($owner, $category, $location, [
            'company_id' => $company->id,
            'title_ar' => 'شقة على الخريطة بحي الشرق',
            'price_egp' => 1850000.00,
            'latitude' => 26.5569500,
            'longitude' => 31.6947800,
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
        ]);

        PropertyImage::create([
            'property_id' => $withCoords->id,
            'disk' => 'public',
            'file_path' => 'properties/map/pin.jpg',
            'mime_type' => 'image/jpeg',
            'file_size_bytes' => 102400,
            'is_primary' => true,
            'sort_order' => 0,
        ]);

        // 2. Approved + Available without coordinates -> excluded
        $this->createProperty($owner, $category, $location, [
            'title_ar' => 'شقة بدون إحداثيات',
            'latitude' => null,
            'longitude' => null,
            'moderation_status' => ModerationStatus::Approved,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => now()->subHour(),
        ]);

        // 3. Pending with coordinates -> excluded until approved
        $pendingWithCoords = $this->createProperty($owner, $category, $location, [
            'title_ar' => 'شقة قيد المراجعة بإحداثيات',
            'latitude' => 26.5600000,
            'longitude' => 31.7000000,
            'moderation_status' => ModerationStatus::PendingReview,
            'availability_status' => AvailabilityStatus::Available,
            'published_at' => null,
        ]);

        $res = $this->getJson('/api/v1/properties/map-pins');
        $res->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $withCoords->id)
            ->assertJsonPath('data.0.slug', $withCoords->slug)
            ->assertJsonPath('data.0.reference_code', $withCoords->reference_code)
            ->assertJsonPath('data.0.title_ar', 'شقة على الخريطة بحي الشرق')
            ->assertJsonPath('data.0.transaction_type', 'sale')
            ->assertJsonPath('data.0.area.id', $location->id)
            ->assertJsonPath('data.0.area.name_ar', $location->name_ar)
            ->assertJsonPath('data.0.category.name_ar', $category->name_ar)
            ->assertJsonPath('data.0.company.name_ar', 'شركة سوهاج العقارية')
            ->assertJsonPath('data.0.company.is_verified', true);

        $pin = $res->json('data.0');
        $this->assertEqualsWithDelta(26.55695, $pin['latitude'], 0.000001);
        $this->assertEqualsWithDelta(31.69478, $pin['longitude'], 0.000001);
        $this->assertNotNull($pin['primary_image_url']);

        // Cache invalidation on property approval
        $pendingWithCoords->approve($admin, 'موافقة لإظهارها على الخريطة');

        $resAfterApprove = $this->getJson('/api/v1/properties/map-pins');
        $resAfterApprove->assertOk()->assertJsonCount(2, 'data');

        // Store & Update validation for coordinates
        $this->actingAs($owner)
            ->postJson('/api/v1/portal/properties', [
                'category_id' => $category->id,
                'location_id' => $location->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash',
                'title_ar' => 'عقار بإحداثيات غير صالحة',
                'description_ar' => 'وصف تفصيلي للعقار التجريبي في سوهاج',
                'price_egp' => 1000000,
                'area_sqm' => 100,
                'address_details_ar' => 'شارع الجمهورية - سوهاج',
                'latitude' => 95.5,
                'longitude' => 190.0,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['latitude', 'longitude']);

        $storeValid = $this->actingAs($owner)
            ->postJson('/api/v1/portal/properties', [
                'submit' => false,
                'category_id' => $category->id,
                'location_id' => $location->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash',
                'title_ar' => 'عقار بإحداثيات صحيحة',
                'description_ar' => 'وصف تفصيلي للعقار التجريبي في سوهاج',
                'price_egp' => 1000000,
                'area_sqm' => 100,
                'address_details_ar' => 'شارع الجمهورية - سوهاج',
                'latitude' => 26.5591,
                'longitude' => 31.6957,
            ]);

        $storeValid->assertCreated();
        $this->assertEqualsWithDelta(26.5591, $storeValid->json('data.latitude'), 0.00001);
        $this->assertEqualsWithDelta(31.6957, $storeValid->json('data.longitude'), 0.00001);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createProperty(User $owner, Category $category, Location $location, array $overrides = []): Property
    {
        return Property::unguarded(fn (): Property => Property::create(array_merge([
            'reference_code' => 'RES-2026-' . str_pad((string) random_int(1, 99999), 5, '0', STR_PAD_LEFT),
            'slug' => 'prop-' . Str::lower(Str::random(10)),
            'user_id' => $owner->id,
            'category_id' => $category->id,
            'location_id' => $location->id,
            'transaction_type' => TransactionType::Sale,
            'payment_method' => PaymentMethod::Cash,
            'rental_period' => null,
            'title_ar' => 'عقار تجريبي بسوهاج',
            'description_ar' => 'وصف تفصيلي للعقار التجريبي في محافظة سوهاج',
            'price_egp' => 1200000.00,
            'installment_price_egp' => null,
            'down_payment_egp' => null,
            'installment_period_months' => null,
            'insurance_deposit_egp' => null,
            'area_sqm' => 120.00,
            'bedrooms' => 3,
            'bathrooms' => 2,
            'address_details_ar' => 'شارع 15 - سوهاج',
            'contact_phone' => '01012345678',
            'contact_whatsapp' => '01012345678',
            'moderation_status' => ModerationStatus::PendingReview,
            'availability_status' => AvailabilityStatus::Available,
        ], $overrides)));
    }
}
