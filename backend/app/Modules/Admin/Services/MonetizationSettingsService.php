<?php

declare(strict_types=1);

namespace App\Modules\Admin\Services;

use App\Modules\Admin\Models\SiteSetting;
use App\Modules\Admin\Models\SubscriptionPlan;
use App\Modules\Company\Models\Company;

class MonetizationSettingsService
{
    public const DEFAULT_COMMISSION_TERMS = 'أقرّ بصفتي مالك العقار أو المفوّض الرسمي ببيعه/تأجيره بموافقتي على عرض الوحدة مجاناً عبر إدارة منصة RESIDENZA، والتزامي بسداد عمولة الوساطة المتفق عليها عند إتمام التعاقد مع أي مشترٍ أو مستأجر يتم تحويله عبر المنصة. يتم إخفاء رقم هاتفي الشخصي وإظهار رقم إدارة المنصة لتنظيم المعاينات الجادة.';

    /**
     * @return array<string, mixed>
     */
    public static function get(): array
    {
        $keys = [
            'commission_enabled',
            'default_commission_rate',
            'commission_terms_text',
            'direct_fee_enabled',
            'direct_listing_fee',
            'direct_listing_duration_days',
            'founding_partner_total_slots',
            'founding_partner_free_days',
            'vodafone_cash_number',
            'instapay_handle',
        ];

        $settings = SiteSetting::query()
            ->whereIn('key', $keys)
            ->pluck('value', 'key');

        $commissionEnabled = $settings->has('commission_enabled')
            ? filter_var($settings->get('commission_enabled'), FILTER_VALIDATE_BOOLEAN)
            : true;

        $directFeeEnabled = $settings->has('direct_fee_enabled')
            ? filter_var($settings->get('direct_fee_enabled'), FILTER_VALIDATE_BOOLEAN)
            : true;

        $defaultCommissionRate = $settings->has('default_commission_rate')
            ? round((float) $settings->get('default_commission_rate'), 2)
            : 2.0;

        $directListingFee = $settings->has('direct_listing_fee')
            ? max(0, (int) $settings->get('direct_listing_fee'))
            : 200;

        $directListingDurationDays = $settings->has('direct_listing_duration_days')
            ? max(1, (int) $settings->get('direct_listing_duration_days'))
            : 45;

        $foundingTotal = $settings->has('founding_partner_total_slots')
            ? max(0, (int) $settings->get('founding_partner_total_slots'))
            : 10;

        $foundingFreeDays = $settings->has('founding_partner_free_days')
            ? max(1, (int) $settings->get('founding_partner_free_days'))
            : 60;

        $usedSlots = min($foundingTotal, Company::query()->count());
        $remainingSlots = max(0, $foundingTotal - $usedSlots);

        $plans = SubscriptionPlan::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (SubscriptionPlan $plan) => [
                'id' => $plan->id,
                'code' => $plan->code,
                'name_ar' => $plan->name_ar,
                'monthly_price' => (int) $plan->monthly_price,
                'quarterly_price' => (int) $plan->quarterly_price,
                'max_properties' => (int) $plan->max_properties,
                'max_posters_per_month' => (int) $plan->max_posters_per_month,
                'is_verified_badge' => (bool) $plan->is_verified_badge,
                'is_featured_on_map' => (bool) $plan->is_featured_on_map,
                'hero_banner_days' => (int) $plan->hero_banner_days,
                'sort_order' => (int) $plan->sort_order,
                'is_active' => (bool) $plan->is_active,
            ])
            ->values()
            ->all();

        $platform = PlatformPublisherConfig::get();

        return [
            'individual' => [
                'commission_enabled' => $commissionEnabled,
                'default_commission_rate' => $defaultCommissionRate,
                'commission_terms_text' => (string) ($settings->get('commission_terms_text') ?: self::DEFAULT_COMMISSION_TERMS),
                'direct_fee_enabled' => $directFeeEnabled,
                'direct_listing_fee' => $directListingFee,
                'direct_listing_duration_days' => $directListingDurationDays,
                'vodafone_cash_number' => (string) ($settings->get('vodafone_cash_number') ?: $platform['phone']),
                'instapay_handle' => (string) ($settings->get('instapay_handle') ?: 'residenza@instapay'),
            ],
            'founding_partner' => [
                'total_slots' => $foundingTotal,
                'used_slots' => $usedSlots,
                'remaining_slots' => $remainingSlots,
                'free_days' => $foundingFreeDays,
            ],
            'plans' => $plans,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function update(array $data): array
    {
        $scalarMap = [
            'commission_enabled' => fn ($v) => $v ? '1' : '0',
            'default_commission_rate' => fn ($v) => (string) round((float) $v, 2),
            'commission_terms_text' => fn ($v) => trim((string) $v),
            'direct_fee_enabled' => fn ($v) => $v ? '1' : '0',
            'direct_listing_fee' => fn ($v) => (string) max(0, (int) $v),
            'direct_listing_duration_days' => fn ($v) => (string) max(1, (int) $v),
            'founding_partner_total_slots' => fn ($v) => (string) max(0, (int) $v),
            'founding_partner_free_days' => fn ($v) => (string) max(1, (int) $v),
            'vodafone_cash_number' => fn ($v) => trim((string) $v),
            'instapay_handle' => fn ($v) => trim((string) $v),
        ];

        foreach ($scalarMap as $key => $formatter) {
            if (array_key_exists($key, $data)) {
                SiteSetting::query()->updateOrCreate(
                    ['key' => $key],
                    ['value' => $formatter($data[$key])]
                );
            }
        }

        if (isset($data['plans']) && is_array($data['plans'])) {
            foreach ($data['plans'] as $planInput) {
                if (! is_array($planInput) || empty($planInput['code'])) {
                    continue;
                }

                $plan = SubscriptionPlan::query()->where('code', (string) $planInput['code'])->first();
                if (! $plan) {
                    continue;
                }

                $plan->fill([
                    'name_ar' => $planInput['name_ar'] ?? $plan->name_ar,
                    'monthly_price' => isset($planInput['monthly_price']) ? (int) $planInput['monthly_price'] : $plan->monthly_price,
                    'quarterly_price' => isset($planInput['quarterly_price']) ? (int) $planInput['quarterly_price'] : $plan->quarterly_price,
                    'max_properties' => isset($planInput['max_properties']) ? (int) $planInput['max_properties'] : $plan->max_properties,
                    'max_posters_per_month' => isset($planInput['max_posters_per_month']) ? (int) $planInput['max_posters_per_month'] : $plan->max_posters_per_month,
                    'is_verified_badge' => array_key_exists('is_verified_badge', $planInput) ? (bool) $planInput['is_verified_badge'] : $plan->is_verified_badge,
                    'is_featured_on_map' => array_key_exists('is_featured_on_map', $planInput) ? (bool) $planInput['is_featured_on_map'] : $plan->is_featured_on_map,
                    'hero_banner_days' => isset($planInput['hero_banner_days']) ? (int) $planInput['hero_banner_days'] : $plan->hero_banner_days,
                    'is_active' => array_key_exists('is_active', $planInput) ? (bool) $planInput['is_active'] : $plan->is_active,
                ]);
                $plan->save();
            }
        }

        return self::get();
    }
}
