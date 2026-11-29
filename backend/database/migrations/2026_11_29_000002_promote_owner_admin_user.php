<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        $updates = [
            'role' => 'admin',
            'account_type' => 'admin',
            'status' => 'active',
        ];

        if (Schema::hasColumn('users', 'is_active')) {
            $updates['is_active'] = true;
        }

        DB::table('users')
            ->whereRaw('LOWER(email) = ?', ['adhammemadd201@gmail.com'])
            ->update($updates);
    }

    public function down(): void
    {
        // Intentional no-op: do not demote owner account on rollback.
    }
};
