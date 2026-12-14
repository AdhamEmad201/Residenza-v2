<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('subscription_plans')) {
            Schema::create('subscription_plans', function (Blueprint $table) {
                $table->id();
                $table->string('code', 50)->unique();
                $table->string('name_ar', 120);
                $table->unsignedInteger('monthly_price')->default(0);
                $table->unsignedInteger('quarterly_price')->default(0);
                $table->unsignedInteger('max_properties')->default(10);
                $table->unsignedInteger('max_posters_per_month')->default(10);
                $table->boolean('is_verified_badge')->default(false);
                $table->boolean('is_featured_on_map')->default(false);
                $table->unsignedInteger('hero_banner_days')->default(0);
                $table->unsignedInteger('sort_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        Schema::table('properties', function (Blueprint $table) {
            if (! Schema::hasColumn('properties', 'listing_monetization_type')) {
                $table->string('listing_monetization_type', 32)
                    ->default('company_plan')
                    ->index()
                    ->after('availability_status');
            }
            if (! Schema::hasColumn('properties', 'agreed_commission_rate')) {
                $table->decimal('agreed_commission_rate', 5, 2)
                    ->nullable()
                    ->after('listing_monetization_type');
            }
            if (! Schema::hasColumn('properties', 'commission_agreed_at')) {
                $table->timestamp('commission_agreed_at')
                    ->nullable()
                    ->after('agreed_commission_rate');
            }
            if (! Schema::hasColumn('properties', 'payment_status')) {
                $table->string('payment_status', 32)
                    ->default('not_required')
                    ->index()
                    ->after('commission_agreed_at');
            }
            if (! Schema::hasColumn('properties', 'expires_at')) {
                $table->timestamp('expires_at')
                    ->nullable()
                    ->index()
                    ->after('payment_status');
            }
        });

        // Seed default subscription plans idempotently
        $now = now();
        $defaultPlans = [
            [
                'code' => 'starter',
                'name_ar' => 'باقة البداية (Starter)',
                'monthly_price' => 450,
                'quarterly_price' => 1200,
                'max_properties' => 15,
                'max_posters_per_month' => 15,
                'is_verified_badge' => true,
                'is_featured_on_map' => false,
                'hero_banner_days' => 0,
                'sort_order' => 1,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'code' => 'pro',
                'name_ar' => 'باقة النمو الاحترافية (Pro)',
                'monthly_price' => 950,
                'quarterly_price' => 2500,
                'max_properties' => 50,
                'max_posters_per_month' => 60,
                'is_verified_badge' => true,
                'is_featured_on_map' => true,
                'hero_banner_days' => 7,
                'sort_order' => 2,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'code' => 'developer_vip',
                'name_ar' => 'باقة المطورين (Developer VIP)',
                'monthly_price' => 1950,
                'quarterly_price' => 5200,
                'max_properties' => 250,
                'max_posters_per_month' => 250,
                'is_verified_badge' => true,
                'is_featured_on_map' => true,
                'hero_banner_days' => 30,
                'sort_order' => 3,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ];

        foreach ($defaultPlans as $plan) {
            if (! DB::table('subscription_plans')->where('code', $plan['code'])->exists()) {
                DB::table('subscription_plans')->insert($plan);
            }
        }
    }

    public function down(): void
    {
        Schema::table('properties', function (Blueprint $table) {
            $cols = [
                'listing_monetization_type',
                'agreed_commission_rate',
                'commission_agreed_at',
                'payment_status',
                'expires_at',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('properties', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::dropIfExists('subscription_plans');
    }
};
