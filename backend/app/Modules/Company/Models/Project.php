<?php

declare(strict_types=1);

namespace App\Modules\Company\Models;

use App\Modules\Property\Models\Property;
use App\Modules\Taxonomy\Models\Location;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Project extends Model
{
    use HasFactory;

    protected $fillable = [
        'company_id',
        'name',
        'slug',
        'type',
        'location',
        'area_id',
        'latitude',
        'longitude',
        'description',
        'cover_path',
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

    protected function casts(): array
    {
        return [
            'area_id' => 'integer',
            'latitude' => 'float',
            'longitude' => 'float',
            'base_price_per_sqm' => 'decimal:2',
            'premium_rules' => 'array',
            'garden_price_value' => 'decimal:2',
            'roof_price_value' => 'decimal:2',
            'default_parking_price' => 'decimal:2',
            'default_maintenance_rate_percent' => 'decimal:2',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Project $project) {
            if (trim((string) $project->slug) === '') {
                $base = Str::slug((string) $project->name, '-', 'ar');
                if ($base === '') {
                    $base = 'project';
                }
                $base = Str::limit($base, 180, '');
                $candidate = $base;
                $suffix = 1;

                while (
                    self::query()
                        ->where('slug', $candidate)
                        ->when($project->id !== null, fn ($q) => $q->where('id', '!=', $project->id))
                        ->exists()
                ) {
                    $suffix++;
                    $candidate = $base . '-' . $suffix;
                }

                $project->slug = $candidate;
            }
        });
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class, 'company_id');
    }

    public function area(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'area_id');
    }

    public function properties(): HasMany
    {
        return $this->hasMany(Property::class, 'project_id');
    }
}
