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
        Schema::table('properties', function (Blueprint $table) {
            if (! Schema::hasColumn('properties', 'payment_option')) {
                $table->string('payment_option', 24)->default('cash')->after('payment_method');
            }
            if (! Schema::hasColumn('properties', 'down_payment_egp')) {
                $table->decimal('down_payment_egp', 14, 2)->nullable()->after('installment_price_egp');
            }
            if (! Schema::hasColumn('properties', 'installment_years')) {
                $table->unsignedTinyInteger('installment_years')->nullable()->after('installment_period_months');
            }
            if (! Schema::hasColumn('properties', 'installment_frequency')) {
                $table->string('installment_frequency', 24)->nullable()->after('installment_years');
            }
        });

        // Backfill payment_option and installment_years for existing records
        DB::table('properties')
            ->where('payment_method', 'installment')
            ->update(['payment_option' => 'installments']);

        DB::table('properties')
            ->where('payment_method', 'cash_or_installment')
            ->update(['payment_option' => 'both']);

        DB::table('properties')
            ->whereNotNull('installment_period_months')
            ->whereNull('installment_years')
            ->get(['id', 'installment_period_months'])
            ->each(function (object $row): void {
                $years = max(1, min(30, (int) round(((int) $row->installment_period_months) / 12)));
                DB::table('properties')
                    ->where('id', $row->id)
                    ->update([
                        'installment_years' => $years,
                        'installment_frequency' => 'monthly',
                    ]);
            });
    }

    public function down(): void
    {
        Schema::table('properties', function (Blueprint $table) {
            $cols = array_values(array_filter([
                Schema::hasColumn('properties', 'installment_frequency') ? 'installment_frequency' : null,
                Schema::hasColumn('properties', 'installment_years') ? 'installment_years' : null,
                Schema::hasColumn('properties', 'payment_option') ? 'payment_option' : null,
            ]));

            if ($cols !== []) {
                $table->dropColumn($cols);
            }
        });
    }
};
