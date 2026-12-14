<?php

declare(strict_types=1);

namespace App\Modules\Admin\Controllers;

use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Modules\Admin\Models\AdminAuditLog;
use App\Modules\Admin\Services\MonetizationSettingsService;
use App\Modules\Moderation\Models\ModerationLog;
use App\Modules\Moderation\Resources\AdminPropertyResource;
use App\Modules\Property\Models\Property;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class AdminMonetizationController extends Controller
{
    public function publicSettings(): JsonResponse
    {
        return ApiResponse::success(
            MonetizationSettingsService::get(),
            'تم جلب إعدادات الباقات والعمولات بنجاح'
        );
    }

    public function show(): JsonResponse
    {
        return ApiResponse::success(
            MonetizationSettingsService::get(),
            'تم جلب إعدادات الباقات والعمولات بنجاح'
        );
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'commission_enabled' => ['sometimes', 'boolean'],
            'default_commission_rate' => ['sometimes', 'numeric', 'min:0', 'max:25'],
            'commission_terms_text' => ['sometimes', 'string', 'min:10', 'max:3000'],
            'direct_fee_enabled' => ['sometimes', 'boolean'],
            'direct_listing_fee' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'direct_listing_duration_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'founding_partner_total_slots' => ['sometimes', 'integer', 'min:0', 'max:500'],
            'founding_partner_free_days' => ['sometimes', 'integer', 'min:1', 'max:365'],
            'vodafone_cash_number' => ['sometimes', 'string', 'max:32'],
            'instapay_handle' => ['sometimes', 'string', 'max:120'],
            'plans' => ['sometimes', 'array'],
            'plans.*.code' => ['required_with:plans', 'string', 'exists:subscription_plans,code'],
            'plans.*.name_ar' => ['sometimes', 'string', 'min:2', 'max:120'],
            'plans.*.monthly_price' => ['sometimes', 'integer', 'min:0', 'max:500000'],
            'plans.*.quarterly_price' => ['sometimes', 'integer', 'min:0', 'max:1500000'],
            'plans.*.max_properties' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'plans.*.max_posters_per_month' => ['sometimes', 'integer', 'min:0', 'max:10000'],
            'plans.*.is_verified_badge' => ['sometimes', 'boolean'],
            'plans.*.is_featured_on_map' => ['sometimes', 'boolean'],
            'plans.*.hero_banner_days' => ['sometimes', 'integer', 'min:0', 'max:365'],
            'plans.*.is_active' => ['sometimes', 'boolean'],
        ]);

        $updated = MonetizationSettingsService::update($validated);

        AdminAuditLog::query()->create([
            'admin_id' => $request->user()->id,
            'action' => 'monetization_settings_updated',
            'target_type' => 'monetization_settings',
            'target_id' => null,
            'details' => ['keys' => array_keys($validated)],
        ]);

        return ApiResponse::success(
            $updated,
            'تم حفظ إعدادات الباقات والعمولات بنجاح'
        );
    }

    public function listings(Request $request): JsonResponse
    {
        $type = $request->query('type');
        $paymentStatus = $request->query('payment_status');

        $query = Property::query()
            ->whereIn('listing_monetization_type', ['individual_commission', 'individual_paid'])
            ->with(['user', 'category', 'location', 'images'])
            ->orderByRaw("CASE WHEN payment_status = 'pending_payment' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at');

        if (is_string($type) && in_array($type, ['individual_commission', 'individual_paid'], true)) {
            $query->where('listing_monetization_type', $type);
        }

        if (is_string($paymentStatus) && in_array($paymentStatus, ['not_required', 'pending_payment', 'paid'], true)) {
            $query->where('payment_status', $paymentStatus);
        }

        $items = $query->limit(60)->get();

        return ApiResponse::success(
            AdminPropertyResource::collection($items),
            'تم جلب إعلانات الأفراد بنجاح'
        );
    }

    public function approvePayment(Request $request, Property $property): JsonResponse
    {
        $settings = MonetizationSettingsService::get();
        $durationDays = (int) ($settings['individual']['direct_listing_duration_days'] ?? 45);
        $admin = $request->user();

        DB::transaction(function () use ($property, $durationDays, $admin) {
            $fromStatus = $property->moderation_status instanceof ModerationStatus
                ? $property->moderation_status->value
                : (string) $property->moderation_status;

            $property->payment_status = 'paid';
            $property->expires_at = now()->addDays($durationDays);
            $property->moderation_status = ModerationStatus::Approved;
            $property->rejection_reason = null;
            $property->reviewed_by = $admin->id;
            $property->reviewed_at = now();
            if ($property->published_at === null) {
                $property->published_at = now();
            }
            $property->save();

            ModerationLog::query()->create([
                'property_id' => $property->id,
                'actor_id' => $admin->id,
                'from_status' => $fromStatus,
                'to_status' => ModerationStatus::Approved->value,
                'action' => 'approve_payment',
                'notes' => "تأكيد الدفع وتفعيل الإعلان لمدة {$durationDays} يوماً.",
            ]);

            AdminAuditLog::query()->create([
                'admin_id' => $admin->id,
                'action' => 'property_payment_approved',
                'target_type' => 'property',
                'target_id' => $property->id,
                'details' => [
                    'reference_code' => $property->reference_code,
                    'duration_days' => $durationDays,
                    'expires_at' => $property->expires_at?->toIso8601String(),
                ],
            ]);
        });

        Property::flushMapPinsCache();
        $property->refresh()->load(['user', 'category', 'location', 'images']);

        return ApiResponse::success(
            new AdminPropertyResource($property),
            'تم تأكيد الدفع وتفعيل الإعلان بنجاح',
            Response::HTTP_OK
        );
    }
}
