<?php

declare(strict_types=1);

namespace App\Modules\Company\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Company\Models\Company;
use App\Modules\Company\Models\Project;
use App\Modules\Company\Requests\StoreProjectRequest;
use App\Modules\Company\Requests\UpsertCompanyRequest;
use App\Modules\Company\Resources\CompanyResource;
use App\Modules\Company\Resources\ProjectResource;
use App\Modules\Media\Services\ImageOptimizationService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class MyCompanyController extends Controller
{
    private const ALLOWED_IMAGE_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
    private function ensureCompanyIdentityAllowed(Request $request): ?JsonResponse
    {
        $user = $request->user();

        if (! $user || ! $user->canManageCompanyIdentity()) {
            return ApiResponse::error(
                'هوية الشركة متاحة فقط لحسابات الشركات والمطورين والوسطاء العقاريين.',
                'COMPANY_IDENTITY_FORBIDDEN',
                Response::HTTP_FORBIDDEN
            );
        }

        return null;
    }

    public function show(Request $request): JsonResponse
    {
        if ($denied = $this->ensureCompanyIdentityAllowed($request)) {
            return $denied;
        }

        $company = $request->user()->company()->with('projects')->first();

        return ApiResponse::success(
            $company ? new CompanyResource($company) : null,
            $company ? 'تم جلب بيانات الشركة بنجاح' : 'لا يوجد ملف شركة مسجل بعد'
        );
    }

    public function upsert(UpsertCompanyRequest $request): JsonResponse
    {
        if ($denied = $this->ensureCompanyIdentityAllowed($request)) {
            return $denied;
        }

        $user = $request->user();
        $data = $request->validated();

        $company = $user->company()->first() ?? new Company();
        $company->user_id = $user->id;
        $company->name = (string) $data['name'];

        if (array_key_exists('slug', $data) && trim((string) $data['slug']) !== '') {
            $company->slug = (string) $data['slug'];
        } elseif (! $company->exists) {
            $company->slug = '';
        }

        $company->bio = $data['bio'] ?? $company->bio;
        $company->address = $data['address'] ?? $company->address;
        $company->whatsapp = $data['whatsapp'] ?? ($company->whatsapp ?? $user->whatsapp_number);
        $company->phone = $data['phone'] ?? ($company->phone ?? $user->phone);
        $company->accent_color = $data['accent_color'] ?? ($company->accent_color ?: '#9F7753');

        if ($request->hasFile('logo')) {
            $newLogoPath = $this->storePublicImage($request->file('logo'), 'companies/logos', 'logo');
            if ($company->logo_path && str_starts_with($company->logo_path, 'companies/logos/') && ! str_contains($company->logo_path, '..')) {
                Storage::disk('public')->delete($company->logo_path);
            }
            $company->logo_path = $newLogoPath;
        }

        if ($request->hasFile('cover')) {
            $newCoverPath = $this->storePublicImage($request->file('cover'), 'companies/covers', 'cover');
            if ($company->cover_path && str_starts_with($company->cover_path, 'companies/covers/') && ! str_contains($company->cover_path, '..')) {
                Storage::disk('public')->delete($company->cover_path);
            }
            $company->cover_path = $newCoverPath;
        }

        $company->save();
        $company->load('projects');

        return ApiResponse::success(
            new CompanyResource($company),
            'تم حفظ واجهة الشركة بنجاح'
        );
    }

    public function storeProject(StoreProjectRequest $request): JsonResponse
    {
        if ($denied = $this->ensureCompanyIdentityAllowed($request)) {
            return $denied;
        }

        $company = $request->user()->company()->first();

        if (! $company) {
            return ApiResponse::error(
                'يجب إنشاء ملف الشركة أولاً قبل إضافة المشروعات.',
                'COMPANY_REQUIRED',
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        $data = $request->validated();

        $coverPath = null;
        if ($request->hasFile('cover')) {
            $coverPath = $this->storePublicImage($request->file('cover'), 'companies/projects', 'cover');
        }
        $logoPath = null;
        if ($request->hasFile('logo')) {
            $logoPath = $this->storePublicImage($request->file('logo'), 'companies/projects/logos', 'logo');
        }
        $masterplanPath = null;
        if ($request->hasFile('masterplan')) {
            $masterplanPath = $this->storePublicImage($request->file('masterplan'), 'companies/projects/masterplans', 'masterplan');
        }

        $project = Project::create([
            'company_id' => $company->id,
            'name' => (string) $data['name'],
            'slug' => (string) ($data['slug'] ?? ''),
            'type' => (string) ($data['type'] ?? 'compound'),
            'location' => (string) $data['location'],
            'area_id' => $data['area_id'] ?? null,
            'latitude' => $data['latitude'] ?? null,
            'longitude' => $data['longitude'] ?? null,
            'description' => $data['description'] ?? null,
            'cover_path' => $coverPath,
            'logo_path' => $logoPath,
            'masterplan_path' => $masterplanPath,
            'base_price_per_sqm' => $data['base_price_per_sqm'] ?? null,
            'premium_rules' => $data['premium_rules'] ?? [],
            'garden_price_mode' => $data['garden_price_mode'] ?? null,
            'garden_price_value' => $data['garden_price_value'] ?? null,
            'roof_price_mode' => $data['roof_price_mode'] ?? null,
            'roof_price_value' => $data['roof_price_value'] ?? null,
            'default_parking_price' => $data['default_parking_price'] ?? null,
            'default_maintenance_rate_percent' => $data['default_maintenance_rate_percent'] ?? null,
        ]);

        return ApiResponse::success(
            new ProjectResource($project),
            'تم إضافة المشروع بنجاح',
            Response::HTTP_CREATED
        );
    }

    public function updateProject(StoreProjectRequest $request, int $id): JsonResponse
    {
        if ($denied = $this->ensureCompanyIdentityAllowed($request)) {
            return $denied;
        }

        $company = $request->user()->company()->first();

        if (! $company) {
            return ApiResponse::error(
                'غير مصرح لك بتعديل هذا المشروع.',
                'FORBIDDEN',
                Response::HTTP_FORBIDDEN
            );
        }

        $project = Project::query()
            ->where('id', $id)
            ->where('company_id', $company->id)
            ->firstOrFail();

        $data = $request->validated();

        if ($request->hasFile('cover')) {
            $newCover = $this->storePublicImage($request->file('cover'), 'companies/projects', 'cover');
            if ($project->cover_path) {
                Storage::disk('public')->delete($project->cover_path);
            }
            $project->cover_path = $newCover;
        }
        if ($request->hasFile('logo')) {
            $newLogo = $this->storePublicImage($request->file('logo'), 'companies/projects/logos', 'logo');
            if ($project->logo_path) {
                Storage::disk('public')->delete($project->logo_path);
            }
            $project->logo_path = $newLogo;
        }
        if ($request->hasFile('masterplan')) {
            $newMp = $this->storePublicImage($request->file('masterplan'), 'companies/projects/masterplans', 'masterplan');
            if ($project->masterplan_path) {
                Storage::disk('public')->delete($project->masterplan_path);
            }
            $project->masterplan_path = $newMp;
        }

        $project->fill([
            'name' => (string) $data['name'],
            'type' => (string) ($data['type'] ?? $project->type ?? 'compound'),
            'location' => (string) $data['location'],
            'area_id' => array_key_exists('area_id', $data) ? $data['area_id'] : $project->area_id,
            'latitude' => array_key_exists('latitude', $data) ? $data['latitude'] : $project->latitude,
            'longitude' => array_key_exists('longitude', $data) ? $data['longitude'] : $project->longitude,
            'description' => array_key_exists('description', $data) ? $data['description'] : $project->description,
            'base_price_per_sqm' => array_key_exists('base_price_per_sqm', $data) ? $data['base_price_per_sqm'] : $project->base_price_per_sqm,
            'premium_rules' => array_key_exists('premium_rules', $data) ? ($data['premium_rules'] ?? []) : $project->premium_rules,
            'garden_price_mode' => array_key_exists('garden_price_mode', $data) ? $data['garden_price_mode'] : $project->garden_price_mode,
            'garden_price_value' => array_key_exists('garden_price_value', $data) ? $data['garden_price_value'] : $project->garden_price_value,
            'roof_price_mode' => array_key_exists('roof_price_mode', $data) ? $data['roof_price_mode'] : $project->roof_price_mode,
            'roof_price_value' => array_key_exists('roof_price_value', $data) ? $data['roof_price_value'] : $project->roof_price_value,
            'default_parking_price' => array_key_exists('default_parking_price', $data) ? $data['default_parking_price'] : $project->default_parking_price,
            'default_maintenance_rate_percent' => array_key_exists('default_maintenance_rate_percent', $data) ? $data['default_maintenance_rate_percent'] : $project->default_maintenance_rate_percent,
        ]);
        $project->save();

        return ApiResponse::success(
            new ProjectResource($project),
            'تم تحديث بيانات المشروع وقواعد التسعير بنجاح'
        );
    }

    public function destroyProject(Request $request, int $id): JsonResponse
    {
        if ($denied = $this->ensureCompanyIdentityAllowed($request)) {
            return $denied;
        }

        $company = $request->user()->company()->first();

        if (! $company) {
            return ApiResponse::error(
                'غير مصرح لك بحذف هذا المشروع.',
                'FORBIDDEN',
                Response::HTTP_FORBIDDEN
            );
        }

        $project = Project::query()
            ->where('id', $id)
            ->where('company_id', $company->id)
            ->firstOrFail();

        if ($project->cover_path) {
            Storage::disk('public')->delete($project->cover_path);
        }

        $project->delete();

        return ApiResponse::success(null, 'تم حذف المشروع بنجاح');
    }

    private function storePublicImage(UploadedFile $file, string $directory, string $field = 'image'): string
    {
        $realPath = $file->getRealPath();
        $finfo = $realPath !== false ? finfo_open(FILEINFO_MIME_TYPE) : false;
        $detectedMime = $finfo !== false ? (string) finfo_file($finfo, (string) $realPath) : '';
        if ($finfo !== false) {
            finfo_close($finfo);
        }

        if (! isset(self::ALLOWED_IMAGE_MIMES[$detectedMime])) {
            throw ValidationException::withMessages([
                $field => ['نوع الصورة الفعلي غير مدعوم أو غير صالح. يُسمح فقط بـ JPG و PNG و WebP.'],
            ]);
        }

        $extension = self::ALLOWED_IMAGE_MIMES[$detectedMime];
        $maxWidth = $field === 'logo' ? 512 : ImageOptimizationService::DEFAULT_MAX_WIDTH;
        $optimized = (new ImageOptimizationService())->storeOptimizedPublicImage(
            $file,
            $directory,
            $maxWidth,
            ImageOptimizationService::DEFAULT_QUALITY,
            $extension,
            $detectedMime
        );

        return $optimized['path'];
    }
}
