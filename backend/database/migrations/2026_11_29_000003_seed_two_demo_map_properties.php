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

        $locNewSohag = DB::table('locations')->where('slug', 'new-sohag')->first()
            ?? DB::table('locations')->where('name_ar', 'LIKE', '%سوهاج الجديدة%')->first()
            ?? DB::table('locations')->orderBy('id')->first();

        $locSohagCity = DB::table('locations')->where('slug', 'hayy-sharq')->first()
            ?? DB::table('locations')->where('slug', 'sohag-city')->first()
            ?? DB::table('locations')->where('name_ar', 'LIKE', '%سوهاج%')->first()
            ?? $locNewSohag;

        if (! $catApartment || ! $locNewSohag) {
            return;
        }

        $now = now();
        $phone = $user->phone ?: '01012345678';
        $whatsapp = $user->whatsapp_number ?: $phone;

        $demos = [
            [
                'reference_code' => 'RES-DEMO-0001',
                'slug' => 'demo-luxury-apartment-new-sohag-01',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catApartment->id,
                'location_id' => $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash',
                'rental_period' => null,
                'price_egp' => 2450000.00,
                'installment_price_egp' => null,
                'down_payment_egp' => null,
                'installment_period_months' => null,
                'insurance_deposit_egp' => null,
                'title_ar' => 'شقة فاخرة 165م بالحي الأول - سوهاج الجديدة',
                'description_ar' => 'شقة سكنية فاخرة بمساحة 165 متر مربع في الحي الأول بمدينة سوهاج الجديدة، تشطيب سوبر لوكس، إطلالة مفتوحة وقريبة من الخدمات.',
                'area_sqm' => 165.00,
                'bedrooms' => 3,
                'bathrooms' => 2,
                'floor_level' => 3,
                'total_floors' => 5,
                'finishing_type' => 'super_lux',
                'has_elevator' => true,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => true,
                'address_details_ar' => 'الحي الأول - مدينة سوهاج الجديدة',
                'latitude' => 26.4478000,
                'longitude' => 31.6685000,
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
                'reference_code' => 'RES-DEMO-0002',
                'slug' => 'demo-villa-sohag-city-02',
                'user_id' => $user->id,
                'company_id' => $company?->id,
                'category_id' => $catVilla?->id ?? $catApartment->id,
                'location_id' => $locSohagCity?->id ?? $locNewSohag->id,
                'transaction_type' => 'sale',
                'payment_method' => 'cash',
                'rental_period' => null,
                'price_egp' => 6800000.00,
                'installment_price_egp' => null,
                'down_payment_egp' => null,
                'installment_period_months' => null,
                'insurance_deposit_egp' => null,
                'title_ar' => 'فيلا مستقلة بحديقة - مدينة سوهاج',
                'description_ar' => 'فيلا مستقلة راقية بحديقة خاصة في مدينة سوهاج، مساحة 380 متر مربع، 5 غرف نوم و4 حمامات وتصميم معماري عصري.',
                'area_sqm' => 380.00,
                'bedrooms' => 5,
                'bathrooms' => 4,
                'floor_level' => 1,
                'total_floors' => 2,
                'finishing_type' => 'super_lux',
                'has_elevator' => false,
                'has_electricity_meter' => true,
                'has_water_meter' => true,
                'has_natural_gas' => true,
                'address_details_ar' => 'حي الشرق - مدينة سوهاج',
                'latitude' => 26.5594000,
                'longitude' => 31.6957000,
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
            ->whereIn('reference_code', ['RES-DEMO-0001', 'RES-DEMO-0002'])
            ->delete();
    }
};
