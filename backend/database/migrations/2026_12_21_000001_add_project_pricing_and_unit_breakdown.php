<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            if (! Schema::hasColumn('projects', 'type')) {
                $table->string('type', 32)->default('compound')->after('slug');
            }
            if (! Schema::hasColumn('projects', 'area_id')) {
                $table->foreignId('area_id')->nullable()->after('location')->constrained('locations')->nullOnDelete();
            }
            if (! Schema::hasColumn('projects', 'latitude')) {
                $table->decimal('latitude', 10, 7)->nullable()->after('area_id');
            }
            if (! Schema::hasColumn('projects', 'longitude')) {
                $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
            }
            if (! Schema::hasColumn('projects', 'logo_path')) {
                $table->string('logo_path', 255)->nullable()->after('cover_path');
            }
            if (! Schema::hasColumn('projects', 'masterplan_path')) {
                $table->string('masterplan_path', 255)->nullable()->after('logo_path');
            }
            if (! Schema::hasColumn('projects', 'base_price_per_sqm')) {
                $table->decimal('base_price_per_sqm', 12, 2)->nullable()->after('masterplan_path');
            }
            if (! Schema::hasColumn('projects', 'premium_rules')) {
                $table->json('premium_rules')->nullable()->after('base_price_per_sqm');
            }
            if (! Schema::hasColumn('projects', 'garden_price_mode')) {
                $table->string('garden_price_mode', 32)->nullable()->after('premium_rules');
            }
            if (! Schema::hasColumn('projects', 'garden_price_value')) {
                $table->decimal('garden_price_value', 12, 2)->nullable()->after('garden_price_mode');
            }
            if (! Schema::hasColumn('projects', 'roof_price_mode')) {
                $table->string('roof_price_mode', 32)->nullable()->after('garden_price_value');
            }
            if (! Schema::hasColumn('projects', 'roof_price_value')) {
                $table->decimal('roof_price_value', 12, 2)->nullable()->after('roof_price_mode');
            }
            if (! Schema::hasColumn('projects', 'default_parking_price')) {
                $table->decimal('default_parking_price', 12, 2)->nullable()->after('roof_price_value');
            }
            if (! Schema::hasColumn('projects', 'default_maintenance_rate_percent')) {
                $table->decimal('default_maintenance_rate_percent', 5, 2)->nullable()->after('default_parking_price');
            }
        });

        Schema::table('properties', function (Blueprint $table) {
            if (! Schema::hasColumn('properties', 'pricing_mode')) {
                $table->string('pricing_mode', 16)->default('total')->after('price_egp');
            }
            if (! Schema::hasColumn('properties', 'base_price_per_sqm')) {
                $table->decimal('base_price_per_sqm', 12, 2)->nullable()->after('pricing_mode');
            }
            if (! Schema::hasColumn('properties', 'applied_premium_rules')) {
                $table->json('applied_premium_rules')->nullable()->after('base_price_per_sqm');
            }
            if (! Schema::hasColumn('properties', 'premium_percent_total')) {
                $table->decimal('premium_percent_total', 6, 2)->nullable()->after('applied_premium_rules');
            }
            if (! Schema::hasColumn('properties', 'price_per_sqm')) {
                $table->decimal('price_per_sqm', 12, 2)->nullable()->after('premium_percent_total');
            }
            if (! Schema::hasColumn('properties', 'garden_area_sqm')) {
                $table->decimal('garden_area_sqm', 10, 2)->nullable()->after('area_sqm');
            }
            if (! Schema::hasColumn('properties', 'garden_price_total')) {
                $table->decimal('garden_price_total', 14, 2)->nullable()->after('garden_area_sqm');
            }
            if (! Schema::hasColumn('properties', 'roof_area_sqm')) {
                $table->decimal('roof_area_sqm', 10, 2)->nullable()->after('garden_price_total');
            }
            if (! Schema::hasColumn('properties', 'roof_price_total')) {
                $table->decimal('roof_price_total', 14, 2)->nullable()->after('roof_area_sqm');
            }
            if (! Schema::hasColumn('properties', 'has_parking')) {
                $table->boolean('has_parking')->default(false)->after('roof_price_total');
            }
            if (! Schema::hasColumn('properties', 'parking_price')) {
                $table->decimal('parking_price', 12, 2)->nullable()->after('has_parking');
            }
            if (! Schema::hasColumn('properties', 'maintenance_deposit_percent')) {
                $table->decimal('maintenance_deposit_percent', 5, 2)->nullable()->after('parking_price');
            }
            if (! Schema::hasColumn('properties', 'maintenance_deposit_amount')) {
                $table->decimal('maintenance_deposit_amount', 14, 2)->nullable()->after('maintenance_deposit_percent');
            }
        });
    }

    public function down(): void
    {
        Schema::table('properties', function (Blueprint $table) {
            $cols = [
                'pricing_mode',
                'base_price_per_sqm',
                'applied_premium_rules',
                'premium_percent_total',
                'price_per_sqm',
                'garden_area_sqm',
                'garden_price_total',
                'roof_area_sqm',
                'roof_price_total',
                'has_parking',
                'parking_price',
                'maintenance_deposit_percent',
                'maintenance_deposit_amount',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('properties', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            if (Schema::hasColumn('projects', 'area_id')) {
                $table->dropConstrainedForeignId('area_id');
            }
            $cols = [
                'type',
                'latitude',
                'longitude',
                'logo_path',
                'masterplan_path',
                'base_price_per_sqm',
                'premium_rules',
                'garden_price_mode',
                'garden_price_value',
                'roof_price_mode',
                'roof_price_value',
                'default_parking_price',
                'default_maintenance_rate_percent',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('projects', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
