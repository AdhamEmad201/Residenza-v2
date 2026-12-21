<?php

declare(strict_types=1);

namespace App\Modules\Property\Controllers;

use App\Enums\AvailabilityStatus;
use App\Enums\ModerationStatus;
use App\Http\Controllers\Controller;
use App\Modules\Admin\Services\MonetizationSettingsService;
use App\Modules\Admin\Services\PlatformPublisherConfig;
use App\Modules\Media\Services\PropertyMediaService;
use App\Modules\Moderation\Services\ModerationService;
use App\Modules\Property\Models\Property;
use App\Modules\Property\Requests\StorePropertyRequest;
use App\Modules\Property\Requests\UpdateAvailabilityRequest;
use App\Modules\Property\Requests\UpdatePropertyRequest;
use App\Modules\Property\Resources\PortalPropertyResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\Response;

class PortalPropertyController extends Controller
{
    public function __construct(
        private readonly PropertyMediaService $mediaService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = Property::query()
            ->where('user_id', $request->user()->id)
            ->with(['category', 'location', 'images', 'documents']);

        if (is_string($modStatus = $request->query('moderation_status')) && ModerationStatus::tryFrom($modStatus) !== null) {
            $query->where('moderation_status', $modStatus);
        }

        if (is_string($availStatus = $request->query('availability_status')) && AvailabilityStatus::tryFrom($availStatus) !== null) {
            $query->where('availability_status', $availStatus);
        }

        $query->orderByDesc('created_at')->orderByDesc('id');

        $perPage = (int) $request->query('per_page', 12);
        $perPage = max(1, min(50, $perPage));

        $paginator = $query->paginate($perPage);

        return ApiResponse::success(
            PortalPropertyResource::collection($paginator->items()),
            'تم جلب عقاراتك بنجاح',
            Response::HTTP_OK,
            [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ]
        );
    }

    public function store(StorePropertyRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();
        $shouldSubmit = filter_var($data['submit'] ?? true, FILTER_VALIDATE_BOOLEAN);
        $uploadedImages = $request->file('images', []);
        $requestedMonetizationType = $data['listing_monetization_type'] ?? null;
        $commissionAgreed = array_key_exists('commission_agreed', $data)
            ? filter_var($data['commission_agreed'], FILTER_VALIDATE_BOOLEAN)
            : null;
        unset($data['submit'], $data['images'], $data['commission_agreed']);

        $company = $user->company()->first();
        if ($company) {
            if (! $user->isAdmin()) {
                $maxProperties = max(0, (int) ($company->max_properties ?? 5));
                $currentCount = Property::query()->where('company_id', $company->id)->count();
                if ($currentCount >= $maxProperties) {
                    return ApiResponse::error(
                        "تم الوصول للحد الأقصى للعقارات المسموح بها في باقتك الحالية ({$maxProperties} عقارات). يرجى ترقية الباقة أو التواصل مع الإدارة.",
                        'COMPANY_PROPERTY_QUOTA_EXCEEDED',
                        Response::HTTP_FORBIDDEN
                    );
                }
            }
            $data['company_id'] = $company->id;
        }
        if (isset($data['project_id'])) {
            $ownsProject = $company !== null && $company->projects()->where('id', (int) $data['project_id'])->exists();
            if (! $ownsProject) {
                return ApiResponse::error(
                    'المشروع المحدد لا ينتمي إلى شركتك.',
                    'INVALID_PROJECT_OWNERSHIP',
                    Response::HTTP_UNPROCESSABLE_ENTITY
                );
            }
        }

        $isAdminPlatformListing = $user->isAdmin() && empty($data['company_id']);
        $platform = $isAdminPlatformListing ? PlatformPublisherConfig::get() : null;

        // Dual Monetization assignment (B2B company_plan vs Individual commission / paid)
        if ($company || $user->isAdmin()) {
            $data['listing_monetization_type'] = 'company_plan';
            $data['payment_status'] = 'not_required';
            $data['agreed_commission_rate'] = null;
            $data['commission_agreed_at'] = null;
        } else {
            $monetization = MonetizationSettingsService::get()['individual'];
            $chosenType = in_array($requestedMonetizationType, ['individual_commission', 'individual_paid'], true)
                ? $requestedMonetizationType
                : 'individual_commission';

            if ($chosenType === 'individual_commission') {
                if (! ($monetization['commission_enabled'] ?? true)) {
                    return ApiResponse::error(
                        'نظام العرض بالعمولة غير متاح حالياً.',
                        'COMMISSION_LISTING_DISABLED',
                        Response::HTTP_UNPROCESSABLE_ENTITY
                    );
                }
                if ($requestedMonetizationType === 'individual_commission' && $commissionAgreed === false) {
                    return ApiResponse::error(
                        'يجب الموافقة على شروط العمولة قبل إرسال الإعلان.',
                        'COMMISSION_AGREEMENT_REQUIRED',
                        Response::HTTP_UNPROCESSABLE_ENTITY
                    );
                }
                $data['listing_monetization_type'] = 'individual_commission';
                $data['agreed_commission_rate'] = (float) ($monetization['default_commission_rate'] ?? 2.0);
                $data['commission_agreed_at'] = now();
                $data['payment_status'] = 'not_required';
            } else {
                if (! ($monetization['direct_fee_enabled'] ?? true)) {
                    return ApiResponse::error(
                        'نظام العرض المباشر برسوم نشر غير متاح حالياً.',
                        'DIRECT_FEE_LISTING_DISABLED',
                        Response::HTTP_UNPROCESSABLE_ENTITY
                    );
                }
                $data['listing_monetization_type'] = 'individual_paid';
                $data['agreed_commission_rate'] = null;
                $data['commission_agreed_at'] = null;
                $data['payment_status'] = 'pending_payment';
            }
        }

        $defaultPhone = $isAdminPlatformListing ? $platform['phone'] : $user->phone;
        $defaultWhatsapp = $isAdminPlatformListing ? $platform['whatsapp'] : ($user->whatsapp_number ?: $user->phone);

        $data['contact_phone'] = (isset($data['contact_phone']) && trim((string) $data['contact_phone']) !== '')
            ? $data['contact_phone']
            : $defaultPhone;
        $data['contact_whatsapp'] = (isset($data['contact_whatsapp']) && trim((string) $data['contact_whatsapp']) !== '')
            ? $data['contact_whatsapp']
            : $defaultWhatsapp;
        $data['slug'] = $this->generateUniqueSlug((string) $data['title_ar']);

        $shouldAutoPublish = $shouldSubmit
            && ($user->isAdmin() || (bool) $user->can_auto_publish)
            && (($data['payment_status'] ?? 'not_required') !== 'pending_payment');

        if ($isAdminPlatformListing && $shouldSubmit) {
            $property = app(ModerationService::class)->createDirectPublished($data, $user);
        } elseif ($shouldAutoPublish) {
            $property = Property::createAutoPublished($data, $user);
        } elseif ($shouldSubmit) {
            $property = Property::submitNew($data, $user);
        } else {
            $property = Property::createDraft($data, $user);
        }

        if (is_array($uploadedImages) && count($uploadedImages) > 0) {
            $this->mediaService->uploadImages($property, $uploadedImages);
        }

        $property->load(['category', 'location', 'images', 'documents', 'moderationLogs']);

        $responseMessage = $shouldAutoPublish
            ? 'تم نشر العقار مباشرة بنجاح'
            : ($shouldSubmit ? 'تم إرسال العقار للمراجعة بنجاح' : 'تم حفظ مسودة العقار بنجاح');

        return ApiResponse::success(
            new PortalPropertyResource($property),
            $responseMessage,
            Response::HTTP_CREATED
        );
    }

    public function show(Property $property): JsonResponse
    {
        Gate::authorize('view', $property);

        $property->load(['category', 'location', 'images', 'documents', 'moderationLogs']);

        return ApiResponse::success(
            new PortalPropertyResource($property),
            'تم جلب بيانات العقار بنجاح'
        );
    }

    public function update(UpdatePropertyRequest $request, Property $property): JsonResponse
    {
        Gate::authorize('update', $property);

        $user = $request->user();
        $data = $request->validated();
        $uploadedImages = $request->file('images', []);
        unset($data['images']);
        $company = $user->company()->first();
        if ($company) {
            if (! $user->isAdmin()) {
                $maxProperties = max(0, (int) ($company->max_properties ?? 5));
                $currentCount = Property::query()->where('company_id', $company->id)->count();
                if ($currentCount >= $maxProperties) {
                    return ApiResponse::error(
                        "تم الوصول للحد الأقصى للعقارات المسموح بها في باقتك الحالية ({$maxProperties} عقارات). يرجى ترقية الباقة أو التواصل مع الإدارة.",
                        'COMPANY_PROPERTY_QUOTA_EXCEEDED',
                        Response::HTTP_FORBIDDEN
                    );
                }
            }
            $data['company_id'] = $company->id;
        }
        if (array_key_exists('project_id', $data) && $data['project_id'] !== null) {
            $ownsProject = $company !== null && $company->projects()->where('id', (int) $data['project_id'])->exists();
            if (! $ownsProject) {
                return ApiResponse::error(
                    'المشروع المحدد لا ينتمي إلى شركتك.',
                    'INVALID_PROJECT_OWNERSHIP',
                    Response::HTTP_UNPROCESSABLE_ENTITY
                );
            }
        }

        $updated = $property->updateByOwner($data, $user);

        if (is_array($uploadedImages) && count($uploadedImages) > 0) {
            $this->mediaService->uploadImages($updated, $uploadedImages);
            if ($updated->moderation_status === ModerationStatus::Approved) {
                $updated->resetModerationForMediaEdit(
                    $user,
                    'إعادة للمراجعة تلقائياً بعد إضافة صور جديدة للعقار'
                );
            }
        }

        $updated->load(['category', 'location', 'images', 'documents', 'moderationLogs']);

        return ApiResponse::success(
            new PortalPropertyResource($updated),
            'تم تحديث بيانات العقار بنجاح'
        );
    }

    public function submit(Request $request, Property $property): JsonResponse
    {
        Gate::authorize('submit', $property);

        try {
            $updated = $property->submitDraft($request->user());
        } catch (InvalidArgumentException $e) {
            return ApiResponse::error(
                $e->getMessage(),
                'INVALID_STATE_TRANSITION',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $updated->load(['category', 'location', 'images', 'documents', 'moderationLogs']);

        return ApiResponse::success(
            new PortalPropertyResource($updated),
            'تم إرسال العقار للمراجعة بنجاح'
        );
    }

    public function resubmit(Request $request, Property $property): JsonResponse
    {
        Gate::authorize('resubmit', $property);

        $notes = is_string($request->input('notes')) ? $request->input('notes') : null;

        try {
            $updated = $property->resubmit($request->user(), $notes);
        } catch (InvalidArgumentException $e) {
            return ApiResponse::error(
                $e->getMessage(),
                'INVALID_STATE_TRANSITION',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $updated->load(['category', 'location', 'images', 'documents', 'moderationLogs']);

        return ApiResponse::success(
            new PortalPropertyResource($updated),
            'تم إعادة إرسال العقار للمراجعة بنجاح'
        );
    }

    public function updateAvailability(UpdateAvailabilityRequest $request, Property $property): JsonResponse
    {
        Gate::authorize('updateAvailability', $property);

        $status = AvailabilityStatus::from((string) $request->validated('availability_status'));
        $updated = $property->setAvailability($status, $request->user());
        $updated->load(['category', 'location', 'images', 'documents']);

        return ApiResponse::success(
            new PortalPropertyResource($updated),
            'تم تحديث حالة توفر العقار بنجاح'
        );
    }

    public function destroy(Property $property): JsonResponse
    {
        Gate::authorize('delete', $property);

        $property->delete();

        return ApiResponse::success(null, 'تم حذف العقار بنجاح');
    }

    private function generateUniqueSlug(string $title): string
    {
        $base = Str::slug($title, '-', 'ar');
        if ($base === '') {
            $base = 'property';
        }
        $base = Str::limit($base, 180, '');

        do {
            $candidate = $base . '-' . Str::lower(Str::random(6));
        } while (Property::withTrashed()->where('slug', $candidate)->exists());

        return $candidate;
    }
}
