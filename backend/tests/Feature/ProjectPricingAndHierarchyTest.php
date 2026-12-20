<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\AccountType;
use App\Enums\ModerationStatus;
use App\Enums\PaymentMethod;
use App\Enums\TransactionType;
use App\Enums\UserRole;
use App\Models\User;
use App\Modules\Company\Models\Company;
use App\Modules\Property\Models\Property;
use App\Modules\Taxonomy\Models\Category;
use App\Modules\Taxonomy\Models\Location;
use Database\Seeders\SohagTaxonomySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProjectPricingAndHierarchyTest extends TestCase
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

    public function test_project_per_sqm_pricing_with_premiums_garden_roof_parking_and_maintenance(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::User,
            'account_type' => AccountType::Company,
            'company_name' => 'شركة النيل للتطوير',
        ]);

        $company = new Company([
            'name' => 'شركة النيل للتطوير',
            'slug' => 'nile-dev-test',
        ]);
        $company->user_id = $user->id;
        $company->max_properties = 50;
        $company->is_verified = true;
        $company->save();

        Sanctum::actingAs($user);

        // 1. Create Project with custom pricing defaults & premium rules
        $projectRes = $this->postJson('/api/v1/my-company/projects', [
            'name' => 'كمبوند ريزيدنزا سوهاج الجديدة',
            'type' => 'compound',
            'location' => 'مدينة سوهاج الجديدة',
            'area_id' => $this->location->id,
            'latitude' => 26.445123,
            'longitude' => 31.671234,
            'base_price_per_sqm' => 20000,
            'premium_rules' => [
                ['label' => 'بحري', 'percent' => 2],
                ['label' => 'لاندسكيب', 'percent' => 3],
                ['label' => 'دور أول', 'percent' => 1],
            ],
            'garden_price_mode' => 'percent_of_unit_sqm',
            'garden_price_value' => 50,
            'roof_price_mode' => 'fixed_per_sqm',
            'roof_price_value' => 5000,
            'default_parking_price' => 150000,
            'default_maintenance_rate_percent' => 8,
        ])->assertStatus(201);

        $projectId = (int) $projectRes->json('data.id');
        $projectSlug = (string) $projectRes->json('data.slug');

        // 2. Create Unit with per_sqm mode inheriting project defaults
        $unitRes = $this->postJson('/api/v1/portal/properties', [
            'project_id' => $projectId,
            'category_id' => $this->category->id,
            'location_id' => $this->location->id,
            'transaction_type' => TransactionType::Sale->value,
            'payment_method' => PaymentMethod::Cash->value,
            'title_ar' => 'شقة أرضي بحديقة ورووف في كمبوند ريزيدنزا',
            'description_ar' => 'شقة بمساحة 150 متر وحديقة 40 متر ورووف 20 متر مع باركينج خاص.',
            'pricing_mode' => 'per_sqm',
            'area_sqm' => 150,
            'applied_premium_rules' => [
                ['label' => 'بحري', 'percent' => 2],
                ['label' => 'لاندسكيب', 'percent' => 3],
            ],
            'garden_area_sqm' => 40,
            'roof_area_sqm' => 20,
            'has_parking' => true,
            'address_details_ar' => 'الحي الرابع، سوهاج الجديدة',
            'submit' => true,
        ])->assertStatus(201);

        // Expected calculations:
        // premium_percent_total = 5%
        // price_per_sqm = round(20000 * 1.05) = 21000
        // base_unit = 21000 * 150 = 3,150,000
        // garden = 40 * (21000 * 50%) = 420,000
        // roof = 20 * 5000 = 100,000
        // parking = 150,000
        // total = 3,820,000
        // maintenance (8%) = 305,600
        $unitRes
            ->assertJsonPath('data.pricing_mode', 'per_sqm')
            ->assertJsonPath('data.premium_percent_total', 5)
            ->assertJsonPath('data.price_per_sqm', 21000)
            ->assertJsonPath('data.garden_price_total', 420000)
            ->assertJsonPath('data.roof_price_total', 100000)
            ->assertJsonPath('data.parking_price', 150000)
            ->assertJsonPath('data.price_egp', '3820000.00')
            ->assertJsonPath('data.maintenance_deposit_percent', 8)
            ->assertJsonPath('data.maintenance_deposit_amount', 305600);

        // Approve unit & verify public project endpoint + map pins grouping payload
        $property = Property::query()->findOrFail((int) $unitRes->json('data.id'));
        $property->moderation_status = ModerationStatus::Approved;
        $property->published_at = now();
        $property->save();
        Property::flushMapPinsCache();

        $this->getJson("/api/v1/projects/{$projectSlug}")
            ->assertOk()
            ->assertJsonPath('data.project.units_count', 1)
            ->assertJsonPath('data.project.min_price_per_sqm', 21000)
            ->assertJsonPath('data.project.min_total_price', 3820000)
            ->assertJsonCount(1, 'data.properties');

        $this->getJson('/api/v1/properties/map-pins')
            ->assertOk()
            ->assertJsonPath('data.0.project.id', $projectId)
            ->assertJsonPath('data.0.project.slug', $projectSlug)
            ->assertJsonPath('data.0.price_per_sqm', 21000);
    }

    public function test_standalone_total_price_property_works_without_project(): void
    {
        $owner = User::factory()->create([
            'role' => UserRole::User,
            'account_type' => AccountType::Individual,
        ]);
        Sanctum::actingAs($owner);

        $res = $this->postJson('/api/v1/portal/properties', [
            'category_id' => $this->category->id,
            'location_id' => $this->location->id,
            'transaction_type' => TransactionType::Sale->value,
            'payment_method' => PaymentMethod::Cash->value,
            'title_ar' => 'شقة مستقلة بسعر إجمالي مباشر',
            'description_ar' => 'شقة مستقلة في حي الشرق بسعر إجمالي بدون ارتباط بمشروع.',
            'pricing_mode' => 'total',
            'price_egp' => 1450000,
            'area_sqm' => 130,
            'address_details_ar' => 'شارع 15، حي الشرق، سوهاج',
            'submit' => true,
        ])->assertStatus(201);

        $res
            ->assertJsonPath('data.pricing_mode', 'total')
            ->assertJsonPath('data.price_egp', '1450000.00')
            ->assertJsonPath('data.project_id', null)
            ->assertJsonPath('data.maintenance_deposit_amount', null);
    }
}
