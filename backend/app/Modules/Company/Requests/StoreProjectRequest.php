<?php

declare(strict_types=1);

namespace App\Modules\Company\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('premium_rules'))) {
            $decoded = json_decode($this->input('premium_rules'), true);
            if (is_array($decoded)) {
                $this->merge(['premium_rules' => $decoded]);
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:200'],
            'slug' => ['nullable', 'string', 'max:220'],
            'type' => ['nullable', 'string', Rule::in(['compound', 'mall', 'tower', 'other'])],
            'location' => ['required', 'string', 'min:2', 'max:250'],
            'area_id' => ['nullable', 'integer', 'exists:locations,id'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'description' => ['nullable', 'string', 'max:3000'],
            'cover' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:4096'],
            'logo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:2048'],
            'masterplan' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:6144'],
            'base_price_per_sqm' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'premium_rules' => ['nullable', 'array', 'max:30'],
            'premium_rules.*.label' => ['required_with:premium_rules', 'string', 'min:1', 'max:100'],
            'premium_rules.*.percent' => ['required_with:premium_rules', 'numeric', 'min:-50', 'max:200'],
            'garden_price_mode' => ['nullable', 'string', Rule::in(['percent_of_unit_sqm', 'fixed_per_sqm'])],
            'garden_price_value' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'roof_price_mode' => ['nullable', 'string', Rule::in(['percent_of_unit_sqm', 'fixed_per_sqm'])],
            'roof_price_value' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'default_parking_price' => ['nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'default_maintenance_rate_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
        ];
    }
}
