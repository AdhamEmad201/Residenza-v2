<?php

declare(strict_types=1);

namespace App\Modules\Admin\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    protected $table = 'subscription_plans';

    protected $fillable = [
        'code',
        'name_ar',
        'monthly_price',
        'quarterly_price',
        'max_properties',
        'max_posters_per_month',
        'is_verified_badge',
        'is_featured_on_map',
        'hero_banner_days',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'monthly_price' => 'integer',
            'quarterly_price' => 'integer',
            'max_properties' => 'integer',
            'max_posters_per_month' => 'integer',
            'is_verified_badge' => 'boolean',
            'is_featured_on_map' => 'boolean',
            'hero_banner_days' => 'integer',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
