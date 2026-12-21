<?php

declare(strict_types=1);

namespace App\Modules\Property\Resources;

use App\Modules\Admin\Services\PlatformPublisherConfig;
use App\Modules\Media\Resources\PropertyDocumentResource;
use App\Modules\Media\Resources\PropertyImageResource;
use App\Modules\Taxonomy\Resources\CategoryResource;
use App\Modules\Taxonomy\Resources\LocationResource;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PortalPropertyResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isPlatformManaged = PlatformPublisherConfig::isPlatformManaged($this->resource);

        return [
            'id' => $this->id,
            'reference_code' => $this->reference_code,
            'slug' => $this->slug,
            'is_platform_managed' => $isPlatformManaged,
            'publisher_name' => $isPlatformManaged
                ? PlatformPublisherConfig::name()
                : ($this->company?->name ?? $this->user?->name),
            'user_id' => $this->user_id,
            'company_id' => $this->company_id,
            'project_id' => $this->project_id,
            'category_id' => $this->category_id,
            'location_id' => $this->location_id,
            'transaction_type' => $this->transaction_type?->value ?? $this->transaction_type,
            'payment_method' => $this->payment_method?->value ?? $this->payment_method,
            'payment_option' => $this->payment_option ?? match ($this->payment_method?->value ?? $this->payment_method) {
                'installment' => 'installments',
                'cash_or_installment' => 'both',
                default => 'cash',
            },
            'rental_period' => $this->rental_period?->value ?? $this->rental_period,
            'title_ar' => $this->title_ar,
            'description_ar' => $this->description_ar,
            'price_egp' => $this->price_egp !== null ? (string) $this->price_egp : null,
            'pricing_mode' => $this->pricing_mode ?: 'total',
            'base_price_per_sqm' => $this->base_price_per_sqm !== null ? (float) $this->base_price_per_sqm : null,
            'applied_premium_rules' => is_array($this->applied_premium_rules) ? $this->applied_premium_rules : [],
            'premium_percent_total' => $this->premium_percent_total !== null ? (float) $this->premium_percent_total : null,
            'price_per_sqm' => $this->price_per_sqm !== null ? (float) $this->price_per_sqm : null,
            'installment_price_egp' => $this->installment_price_egp !== null ? (string) $this->installment_price_egp : null,
            'down_payment_egp' => $this->down_payment_egp !== null ? (string) $this->down_payment_egp : null,
            'installment_period_months' => $this->installment_period_months,
            'installment_years' => $this->installment_years,
            'installment_frequency' => $this->installment_frequency,
            'insurance_deposit_egp' => $this->insurance_deposit_egp !== null ? (string) $this->insurance_deposit_egp : null,
            'area_sqm' => $this->area_sqm !== null ? (string) $this->area_sqm : null,
            'garden_area_sqm' => $this->garden_area_sqm !== null ? (float) $this->garden_area_sqm : null,
            'garden_price_total' => $this->garden_price_total !== null ? (float) $this->garden_price_total : null,
            'roof_area_sqm' => $this->roof_area_sqm !== null ? (float) $this->roof_area_sqm : null,
            'roof_price_total' => $this->roof_price_total !== null ? (float) $this->roof_price_total : null,
            'has_parking' => (bool) $this->has_parking,
            'parking_price' => $this->parking_price !== null ? (float) $this->parking_price : null,
            'maintenance_deposit_percent' => $this->maintenance_deposit_percent !== null ? (float) $this->maintenance_deposit_percent : null,
            'maintenance_deposit_amount' => $this->maintenance_deposit_amount !== null ? (float) $this->maintenance_deposit_amount : null,
            'bedrooms' => $this->bedrooms,
            'bathrooms' => $this->bathrooms,
            'floor_level' => $this->floor_level,
            'total_floors' => $this->total_floors,
            'finishing_type' => $this->finishing_type?->value ?? $this->finishing_type,
            'building_year' => $this->building_year,
            'street_width_meters' => $this->street_width_meters !== null ? (string) $this->street_width_meters : null,
            'facade_type' => $this->facade_type?->value ?? $this->facade_type,
            'declared_legal_status' => $this->declared_legal_status?->value ?? $this->declared_legal_status,
            'has_elevator' => (bool) $this->has_elevator,
            'has_electricity_meter' => (bool) $this->has_electricity_meter,
            'has_water_meter' => (bool) $this->has_water_meter,
            'has_natural_gas' => (bool) $this->has_natural_gas,
            'address_details_ar' => $this->address_details_ar,
            'latitude' => $this->latitude !== null ? (float) $this->latitude : null,
            'longitude' => $this->longitude !== null ? (float) $this->longitude : null,
            'contact_phone' => $this->contact_phone,
            'contact_whatsapp' => $this->contact_whatsapp,
            'moderation_status' => $this->moderation_status?->value ?? $this->moderation_status,
            'availability_status' => $this->availability_status?->value ?? $this->availability_status,
            'listing_monetization_type' => $this->listing_monetization_type ?? 'company_plan',
            'agreed_commission_rate' => $this->agreed_commission_rate !== null ? (float) $this->agreed_commission_rate : null,
            'commission_agreed_at' => $this->commission_agreed_at?->toIso8601String(),
            'payment_status' => $this->payment_status ?? 'not_required',
            'expires_at' => $this->expires_at?->toIso8601String(),
            'rejection_reason' => $this->rejection_reason,
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'published_at' => $this->published_at?->toIso8601String(),
            'is_featured' => (bool) $this->is_featured,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'category' => $this->whenLoaded('category', fn () => new CategoryResource($this->category)),
            'location' => $this->whenLoaded('location', fn () => new LocationResource($this->location)),
            'images' => $this->whenLoaded('images', fn () => PropertyImageResource::collection($this->images)),
            'videos' => $this->formattedVideos(),
            'documents' => $this->whenLoaded('documents', fn () => PropertyDocumentResource::collection($this->documents)),
            'moderation_logs' => $this->whenLoaded('moderationLogs', fn () => $this->moderationLogs->map(fn ($log) => [
                'id' => $log->id,
                'from_status' => $log->from_status?->value ?? $log->from_status,
                'to_status' => $log->to_status?->value ?? $log->to_status,
                'action' => $log->action,
                'notes' => $log->notes,
                'created_at' => $log->created_at?->toIso8601String(),
            ])->values()),
        ];
    }
}
