<?php

declare(strict_types=1);

namespace App\Modules\Admin\Services;

use App\Modules\Admin\Models\SiteSetting;
use App\Modules\Property\Models\Property;

class PlatformPublisherConfig
{
    public const DEFAULT_NAME = 'إدارة منصة RESIDENZA';
    public const DEFAULT_PHONE = '01557377655';
    public const DEFAULT_WHATSAPP = '01557377655';

    /**
     * @return array{name: string, phone: string, whatsapp: string}
     */
    public static function get(): array
    {
        $settings = SiteSetting::query()
            ->whereIn('key', [
                'platform_publisher_name',
                'platform_publisher_phone',
                'platform_publisher_whatsapp',
            ])
            ->pluck('value', 'key');

        $name = trim((string) ($settings->get('platform_publisher_name') ?: config('residenza.platform_publisher_name', self::DEFAULT_NAME)));
        $phone = trim((string) ($settings->get('platform_publisher_phone') ?: config('residenza.platform_publisher_phone', self::DEFAULT_PHONE)));
        $whatsapp = trim((string) ($settings->get('platform_publisher_whatsapp') ?: config('residenza.platform_publisher_whatsapp', self::DEFAULT_WHATSAPP)));

        return [
            'name' => $name !== '' ? $name : self::DEFAULT_NAME,
            'phone' => $phone !== '' ? $phone : self::DEFAULT_PHONE,
            'whatsapp' => $whatsapp !== '' ? $whatsapp : self::DEFAULT_WHATSAPP,
        ];
    }

    public static function name(): string
    {
        return self::get()['name'];
    }

    public static function phone(): string
    {
        return self::get()['phone'];
    }

    public static function whatsapp(): string
    {
        return self::get()['whatsapp'];
    }

    public static function isPlatformManaged(Property $property): bool
    {
        if ($property->company_id !== null) {
            return false;
        }

        if ($property->relationLoaded('user')) {
            return $property->user !== null && $property->user->isAdmin();
        }

        return $property->user()->where('role', 'admin')->exists();
    }
}
