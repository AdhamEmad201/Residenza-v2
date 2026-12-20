<?php

declare(strict_types=1);

namespace App\Modules\Company\Resources;

use App\Modules\Property\Models\Property;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class ProjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $publicUnitsQuery = Property::query()
            ->publicMarketplace()
            ->where('project_id', $this->id);

        $unitsCount = $this->properties_count ?? (clone $publicUnitsQuery)->count();
        $minTotalPrice = (clone $publicUnitsQuery)->min('price_egp');
        $minPricePerSqm = (clone $publicUnitsQuery)->whereNotNull('price_per_sqm')->min('price_per_sqm');

        return [
            'id' => $this->id,
            'company_id' => $this->company_id,
            'name' => $this->name,
            'slug' => $this->slug,
            'type' => $this->type ?: 'compound',
            'location' => $this->location,
            'area_id' => $this->area_id,
            'latitude' => $this->latitude !== null ? (float) $this->latitude : null,
            'longitude' => $this->longitude !== null ? (float) $this->longitude : null,
            'description' => $this->description,
            'cover_path' => $this->cover_path,
            'cover_url' => $this->cover_path ? Storage::disk('public')->url($this->cover_path) : null,
            'logo_path' => $this->logo_path,
            'logo_url' => $this->logo_path ? Storage::disk('public')->url($this->logo_path) : null,
            'masterplan_path' => $this->masterplan_path,
            'masterplan_url' => $this->masterplan_path ? Storage::disk('public')->url($this->masterplan_path) : null,
            'base_price_per_sqm' => $this->base_price_per_sqm !== null ? (float) $this->base_price_per_sqm : null,
            'premium_rules' => is_array($this->premium_rules) ? $this->premium_rules : [],
            'garden_price_mode' => $this->garden_price_mode,
            'garden_price_value' => $this->garden_price_value !== null ? (float) $this->garden_price_value : null,
            'roof_price_mode' => $this->roof_price_mode,
            'roof_price_value' => $this->roof_price_value !== null ? (float) $this->roof_price_value : null,
            'default_parking_price' => $this->default_parking_price !== null ? (float) $this->default_parking_price : null,
            'default_maintenance_rate_percent' => $this->default_maintenance_rate_percent !== null ? (float) $this->default_maintenance_rate_percent : null,
            'units_count' => (int) $unitsCount,
            'min_price_per_sqm' => $minPricePerSqm !== null ? (float) $minPricePerSqm : null,
            'min_total_price' => $minTotalPrice !== null ? (float) $minTotalPrice : null,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
