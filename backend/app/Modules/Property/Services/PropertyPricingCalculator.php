<?php

declare(strict_types=1);

namespace App\Modules\Property\Services;

use App\Modules\Company\Models\Project;
use App\Modules\Property\Models\Property;

class PropertyPricingCalculator
{
    public static function apply(Property $property): void
    {
        $project = null;
        if ($property->project_id !== null) {
            $project = $property->relationLoaded('project')
                ? $property->project
                : Project::query()->find($property->project_id);
        }

        $pricingMode = $property->pricing_mode ?: 'total';
        $property->pricing_mode = $pricingMode;

        if ($pricingMode === 'per_sqm') {
            $basePricePerSqm = $property->base_price_per_sqm !== null && (float) $property->base_price_per_sqm > 0
                ? (float) $property->base_price_per_sqm
                : ($project && $project->base_price_per_sqm !== null ? (float) $project->base_price_per_sqm : null);

            if ($basePricePerSqm !== null && $basePricePerSqm > 0) {
                $property->base_price_per_sqm = $basePricePerSqm;

                $rules = is_array($property->applied_premium_rules) ? $property->applied_premium_rules : [];
                $normalizedRules = [];
                $premiumPercentTotal = 0.0;

                foreach ($rules as $rule) {
                    if (! is_array($rule)) {
                        continue;
                    }
                    $label = trim((string) ($rule['label'] ?? ''));
                    $percent = isset($rule['percent']) ? (float) $rule['percent'] : 0.0;
                    if ($label !== '') {
                        $normalizedRules[] = [
                            'label' => $label,
                            'percent' => round($percent, 2),
                        ];
                        $premiumPercentTotal += $percent;
                    }
                }

                $premiumPercentTotal = round($premiumPercentTotal, 2);
                $property->applied_premium_rules = $normalizedRules;
                $property->premium_percent_total = $premiumPercentTotal;

                $finalPricePerSqm = round($basePricePerSqm * (1 + ($premiumPercentTotal / 100)));
                $property->price_per_sqm = $finalPricePerSqm;

                $areaSqm = $property->area_sqm !== null ? (float) $property->area_sqm : 0.0;
                $baseUnitTotal = $areaSqm > 0 ? round($finalPricePerSqm * $areaSqm) : 0.0;

                // Garden calculation
                $gardenArea = $property->garden_area_sqm !== null ? (float) $property->garden_area_sqm : 0.0;
                $gardenTotal = 0.0;
                if ($gardenArea > 0) {
                    $gardenPerSqm = self::resolveAddonPerSqm(
                        $project?->garden_price_mode,
                        $project?->garden_price_value !== null ? (float) $project->garden_price_value : null,
                        $finalPricePerSqm
                    );
                    if ($gardenPerSqm !== null) {
                        $gardenTotal = round($gardenArea * $gardenPerSqm);
                    } elseif ($property->garden_price_total !== null && (float) $property->garden_price_total > 0) {
                        $gardenTotal = round((float) $property->garden_price_total);
                    }
                    $property->garden_price_total = $gardenTotal;
                } else {
                    $property->garden_price_total = null;
                }

                // Roof calculation
                $roofArea = $property->roof_area_sqm !== null ? (float) $property->roof_area_sqm : 0.0;
                $roofTotal = 0.0;
                if ($roofArea > 0) {
                    $roofPerSqm = self::resolveAddonPerSqm(
                        $project?->roof_price_mode,
                        $project?->roof_price_value !== null ? (float) $project->roof_price_value : null,
                        $finalPricePerSqm
                    );
                    if ($roofPerSqm !== null) {
                        $roofTotal = round($roofArea * $roofPerSqm);
                    } elseif ($property->roof_price_total !== null && (float) $property->roof_price_total > 0) {
                        $roofTotal = round((float) $property->roof_price_total);
                    }
                    $property->roof_price_total = $roofTotal;
                } else {
                    $property->roof_price_total = null;
                }

                // Parking calculation
                $hasParking = (bool) $property->has_parking;
                $parkingTotal = 0.0;
                if ($hasParking) {
                    $parkingVal = $property->parking_price !== null
                        ? (float) $property->parking_price
                        : ($project && $project->default_parking_price !== null ? (float) $project->default_parking_price : 0.0);
                    $parkingTotal = max(0.0, round($parkingVal));
                    $property->parking_price = $parkingTotal;
                } else {
                    $property->parking_price = null;
                }

                $totalPrice = $baseUnitTotal + $gardenTotal + $roofTotal + $parkingTotal;
                if ($totalPrice > 0) {
                    $property->price_egp = $totalPrice;
                }
            }
        }

        // Maintenance deposit calculation (applies to both per_sqm and total modes when configured)
        $effectiveMaintRate = $property->maintenance_deposit_percent !== null
            ? (float) $property->maintenance_deposit_percent
            : ($project && $project->default_maintenance_rate_percent !== null
                ? (float) $project->default_maintenance_rate_percent
                : null);

        $effectiveTotalPrice = $property->price_egp !== null ? (float) $property->price_egp : 0.0;

        if ($effectiveMaintRate !== null && $effectiveMaintRate > 0 && $effectiveTotalPrice > 0) {
            $property->maintenance_deposit_percent = round($effectiveMaintRate, 2);
            $property->maintenance_deposit_amount = round($effectiveTotalPrice * ($effectiveMaintRate / 100));
        } else {
            if ($effectiveMaintRate === null || $effectiveMaintRate <= 0) {
                $property->maintenance_deposit_amount = null;
            }
        }
    }

    private static function resolveAddonPerSqm(?string $mode, ?float $value, float $finalUnitPricePerSqm): ?float
    {
        if ($mode === null || $value === null || $value < 0) {
            return null;
        }

        return match ($mode) {
            'percent_of_unit_sqm' => $finalUnitPricePerSqm * ($value / 100),
            'fixed_per_sqm' => $value,
            default => null,
        };
    }
}
