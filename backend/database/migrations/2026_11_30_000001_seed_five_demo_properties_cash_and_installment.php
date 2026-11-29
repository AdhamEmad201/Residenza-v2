<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (
            ! Schema::hasTable('properties') ||
            ! Schema::hasTable('users') ||
            ! Schema::hasTable('categories') ||
            ! Schema::hasTable('locations')
        ) {
            return;
        }

        $user = DB::table('users')
            ->whereRaw('LOWER(email) = ?', ['adhammemadd201@gmail.com'])
            ->first()
            ?? DB::table('users')->orderBy('id')->first();

        if (! $user) {
            return;
        }

        $company = Schema::hasTable('companies')
            ? DB::table('companies')->where('user_id', $user->id)->first()
                ?? DB::table('companies')->orderBy('id')->first()
            : null;

        $catApartment = DB::table('categories')->where('slug', 'apartment')->first()
            ?? DB::table('categories')->where('name_ar', 'LIKE', '%شقة%')->first()
            ?? DB::table('categories')->orderBy('id')->first();

        $catVilla = DB::table('categories')->where('slug', 'villa')->first()
            ?? DB::table('categories')->where('name_ar', 'LIKE', '%فيلا%')->first()
            ?? $catApartment;

        $catCommercial = DB::table('categories')->where('slug', 'commercial-shop')->first()
            ?? DB::table('categories')->where('name_ar', 'LIKE', '%محل%')->first()
            ?? DB::table('categories')->where('name_ar', 'LIKE', '%تجاري%')->first()
            ?? $catApartment;

        $catLand = DB::table('categories')->where('slug', 'land')->first()
            ?? DB::table('categories')->where('name_ar', 'LIKE', '%أرض%')->first()
            ?? $catApartment;

        $locNewSohag = DB::table('locations')->where('slug', 'new-sohag')->first()
            ?? DB::table('locations')->where('name_ar', 'LIKE', '%سوهاج الجديدة%')->first()
            ?? DB::table('locations')->orderBy('id')->first();

        $locKawamil = DB::table('locations')->where('name_ar', 'LIKE', '%الكوامل%')->first()
            ?? $locNewSohag;

        $locSharq = DB::table('locations')->where('slug', 'hayy-sharq')->first()
            ?? DB::table('locations')->where('slug', 'sohag-city')->first()
            ?? DB::table('locations')->where('name_ar', 'LIKE', '%سوهاج%')->first()
            ?? $locNewSohag;

        $locAkhmim = DB::table('locations')->where('slug', 'akhmim')->first()
            ?? DB::table('locations')->where('name_ar', 'LIKE', '%أخميم%')->first()
            ?? $locSharq;

        if (! $catApartment || ! $locNewSohag) {
            return;
        }

        $now = now();
        $phone = $user->phone ?: '01012345678';
        $whatsapp = $user->whatsapp_number ?: $phone;

        $demos = [
            [
                'reference_code' => 'RES-DEMO-0003',
                'slug' => 'demo-duplex-new-sohag-installment-03',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catApartment->id,
                'location_id' => $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash_or_installment',
                'rental_period' => null,
                'price_egp' => 3200000.00,
                'installment_price_egp' => 3750000.00,
                'down_payment_egp' => 750000.00,
                'installment_period_months' => 48,
                'insurance_deposit_egp' => null,
                'title_ar' => 'شقة دوبلكس 220م بالحي الثاني - سوهاج الجديدة (كاش أو تقسيط)',
                'description_ar' => 'شقة دوبلكس فاخرة بمساحة 220 متر مربع بالحي الثاني في مدينة سوهاج الجديدة، متاحة بنظام الكاش أو التقسيط المرن حتى 48 شهر بمقدم 750 ألف جنيه.',
                'area_sqm' => 220.00,
                'bedrooms' => 4,
                'bathrooms' => 3,
                'floor_level' => 4,
                'total_floors' => 5,
                'finishing_type' => 'lux',
                'has_elevator' => true,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => true,
                'address_details_ar' => 'الحي الثاني - مدينة سوهاج الجديدة',
                'latitude' => 26.4412000,
                'longitude' => 31.6742000,
                'contact_phone' => $phone,
                'contact_whatsapp' => $whatsapp,
                'moderation_status' => 'approved',
                'availability_status' => 'available',
                'reviewed_by' => $user->id,
                'reviewed_at' => $now,
                'published_at' => $now,
                'is_featured' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'reference_code' => 'RES-DEMO-0004',
                'slug' => 'demo-twin-house-kawamil-installment-04',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catVilla?->id ?? $catApartment->id,
                'location_id' => $locKawamil?->id ?? $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'installment',
                'rental_period' => null,
                'price_egp' => 5400000.00,
                'installment_price_egp' => null,
                'down_payment_egp' => 1080000.00,
                'installment_period_months' => 60,
                'insurance_deposit_egp' => null,
                'title_ar' => 'توين هاوس فاخر 290م - الكوامل (تقسيط 5 سنوات)',
                'description_ar' => 'توين هاوس بتصميم معماري راقٍ في الكوامل بالقرب من جامعة سوهاج الجديدة، مساحة 290 متر مربع مع حديقة خاصة وتقسيط حتى 60 شهر.',
                'area_sqm' => 290.00,
                'bedrooms' => 4,
                'bathrooms' => 4,
                'floor_level' => 1,
                'total_floors' => 2,
                'finishing_type' => 'semi_finished',
                'has_elevator' => false,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => false,
                'address_details_ar' => 'منطقة الكوامل - محور الجامعة',
                'latitude' => 26.4715000,
                'longitude' => 31.6620000,
                'contact_phone' => $phone,
                'contact_whatsapp' => $whatsapp,
                'moderation_status' => 'approved',
                'availability_status' => 'available',
                'reviewed_by' => $user->id,
                'reviewed_at' => $now,
                'published_at' => $now,
                'is_featured' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'reference_code' => 'RES-DEMO-0005',
                'slug' => 'demo-commercial-shop-sharq-cash-05',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catCommercial?->id ?? $catApartment->id,
                'location_id' => $locSharq?->id ?? $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash',
                'rental_period' => null,
                'price_egp' => 4100000.00,
                'installment_price_egp' => null,
                'down_payment_egp' => null,
                'installment_period_months' => null,
                'insurance_deposit_egp' => null,
                'title_ar' => 'محل تجاري واجهة 8م بشارع 15 - حي شرق سوهاج',
                'description_ar' => 'محل تجاري بواجهة مميزة 8 أمتار على شارع حيوي بحي شرق مدينة سوهاج، مساحة 95 متر مربع، جاهز للتشغيل الفوري.',
                'area_sqm' => 95.00,
                'bedrooms' => 0,
                'bathrooms' => 1,
                'floor_level' => 0,
                'total_floors' => 6,
                'finishing_type' => 'fully_finished',
                'has_elevator' => false,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => false,
                'address_details_ar' => 'شارع 15 - حي شرق مدينة سوهاج',
                'latitude' => 26.5632000,
                'longitude' => 31.7018000,
                'contact_phone' => $phone,
                'contact_whatsapp' => $whatsapp,
                'moderation_status' => 'approved',
                'availability_status' => 'available',
                'reviewed_by' => $user->id,
                'reviewed_at' => $now,
                'published_at' => $now,
                'is_featured' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'reference_code' => 'RES-DEMO-0006',
                'slug' => 'demo-apartment-akhmim-cash-or-installment-06',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catApartment->id,
                'location_id' => $locAkhmim?->id ?? $locSharq?->id ?? $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash_or_installment',
                'rental_period' => null,
                'price_egp' => 1650000.00,
                'installment_price_egp' => 1950000.00,
                'down_payment_egp' => 450000.00,
                'installment_period_months' => 36,
                'insurance_deposit_egp' => null,
                'title_ar' => 'شقة 145م تشطيب سوبر لوكس - كورنيش أخميم',
                'description_ar' => 'شقة سكنية حديثة بمساحة 145 متر مربع على طريق أخميم سوهاج، 3 غرف نوم و2 حمام، متاحة كاش أو تقسيط على 3 سنوات.',
                'area_sqm' => 145.00,
                'bedrooms' => 3,
                'bathrooms' => 2,
                'floor_level' => 5,
                'total_floors' => 8,
                'finishing_type' => 'super_lux',
                'has_elevator' => true,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => true,
                'address_details_ar' => 'طريق سوهاج أخميم - بجوار الكوبري',
                'latitude' => 26.5648000,
                'longitude' => 31.7385000,
                'contact_phone' => $phone,
                'contact_whatsapp' => $whatsapp,
                'moderation_status' => 'approved',
                'availability_status' => 'available',
                'reviewed_by' => $user->id,
                'reviewed_at' => $now,
                'published_at' => $now,
                'is_featured' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'reference_code' => 'RES-DEMO-0007',
                'slug' => 'demo-land-new-sohag-installment-07',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catLand?->id ?? $catApartment->id,
                'location_id' => $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash_or_installment',
                'rental_period' => null,
                'price_egp' => 2800000.00,
                'installment_price_egp' => 3150000.00,
                'down_payment_egp' => 1000000.00,
                'installment_period_months' => 24,
                'insurance_deposit_egp' => null,
                'title_ar' => 'قطعة أرض سكنية ناصية 400م - الحي الثالث سوهاج الجديدة',
                'description_ar' => 'قطعة أرض سكنية متميزة ناصية على شارعين بالحي الثالث بمدينة سوهاج الجديدة، مساحة 400 متر مربع، ترخيص بناء جاهز، كاش أو تقسيط سنتين.',
                'area_sqm' => 400.00,
                'bedrooms' => null,
                'bathrooms' => null,
                'floor_level' => null,
                'total_floors' => null,
                'finishing_type' => null,
                'has_elevator' => false,
                'has_electricity_meter' => false,
                'has_water_meter' => true,
                'has_natural_gas' => false,
                'address_details_ar' => 'الحي الثالث - مجاورة 2 - سوهاج الجديدة',
                'latitude' => 26.4335000,
                'longitude' => 31.6625000,
                'contact_phone' => $phone,
                'contact_whatsapp' => $whatsapp,
                'moderation_status' => 'approved',
                'availability_status' => 'available',
                'reviewed_by' => $user->id,
                'reviewed_at' => $now,
                'published_at' => $now,
                'is_featured' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ];

        foreach ($demos as $demo) {
            $exists = DB::table('properties')
                ->where('reference_code', $demo['reference_code'])
                ->orWhere('slug', $demo['slug'])
                ->exists();

            if (! $exists) {
                DB::table('properties')->insert($demo);
            }
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('properties')) {
            return;
        }

        DB::table('properties')
            ->whereIn('reference_code', [
                'RES-DEMO-0003',
                'RES-DEMO-0004',
                'RES-DEMO-0005',
                'RES-DEMO-0006',
                'RES-DEMO-0007',
            ])
            ->delete();
    }
};
