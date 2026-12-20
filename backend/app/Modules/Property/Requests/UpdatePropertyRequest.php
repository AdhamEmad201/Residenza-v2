<?php

declare(strict_types=1);

namespace App\Modules\Property\Requests;

use App\Enums\FacadeType;
use App\Enums\FinishingType;
use App\Enums\LegalStatus;
use App\Enums\PaymentMethod;
use App\Enums\RentalPeriod;
use App\Enums\TransactionType;
use App\Modules\Property\Models\Property;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdatePropertyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->filled('payment_option') && ! $this->filled('payment_method')) {
            $updates['payment_method'] = match ($this->input('payment_option')) {
                'installments' => PaymentMethod::Installment->value,
                'both' => PaymentMethod::CashOrInstallment->value,
                'cash' => PaymentMethod::Cash->value,
                default => null,
            };
        }

        if ($this->filled('installment_years') && ! $this->filled('installment_period_months')) {
            $updates['installment_period_months'] = (int) $this->input('installment_years') * 12;
        }

        if ($this->input('payment_option') === 'both' && ! $this->filled('installment_price_egp') && $this->filled('price_egp')) {
            $updates['installment_price_egp'] = $this->input('price_egp');
        }

        if (is_string($this->input('applied_premium_rules'))) {
            $decoded = json_decode($this->input('applied_premium_rules'), true);
            if (is_array($decoded)) {
                $updates['applied_premium_rules'] = $decoded;
            }
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $maxBuildingYear = Carbon::now('Africa/Cairo')->year + 5;

        return [
            'project_id' => ['sometimes', 'nullable', 'integer', 'exists:projects,id'],
            'category_id' => ['sometimes', 'integer', Rule::exists('categories', 'id')->where('is_active', true)],
            'location_id' => ['sometimes', 'integer', Rule::exists('locations', 'id')->where('is_active', true)],
            'transaction_type' => ['sometimes', 'string', Rule::enum(TransactionType::class)],
            'payment_method' => ['sometimes', 'nullable', 'string', Rule::enum(PaymentMethod::class)],
            'payment_option' => ['sometimes', 'nullable', 'string', Rule::in(['cash', 'installments', 'both'])],
            'rental_period' => ['sometimes', 'nullable', 'string', Rule::enum(RentalPeriod::class)],
            'title_ar' => ['sometimes', 'string', 'min:5', 'max:200'],
            'description_ar' => ['sometimes', 'string', 'min:10', 'max:10000'],
            'price_egp' => ['sometimes', 'nullable', 'numeric', 'gt:0', 'max:999999999999.99'],
            'pricing_mode' => ['sometimes', 'nullable', 'string', Rule::in(['total', 'per_sqm'])],
            'base_price_per_sqm' => ['sometimes', 'nullable', 'numeric', 'gt:0', 'max:99999999.99'],
            'applied_premium_rules' => ['sometimes', 'nullable', 'array', 'max:30'],
            'applied_premium_rules.*.label' => ['required_with:applied_premium_rules', 'string', 'min:1', 'max:100'],
            'applied_premium_rules.*.percent' => ['required_with:applied_premium_rules', 'numeric', 'min:-50', 'max:200'],
            'garden_area_sqm' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999.99'],
            'garden_price_total' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'roof_area_sqm' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999.99'],
            'roof_price_total' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'has_parking' => ['sometimes', 'boolean'],
            'parking_price' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:99999999.99'],
            'maintenance_deposit_percent' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:50'],
            'installment_price_egp' => ['sometimes', 'nullable', 'numeric', 'gt:0', 'max:999999999999.99'],
            'down_payment_egp' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'installment_period_months' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:360'],
            'installment_years' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:30'],
            'installment_frequency' => ['sometimes', 'nullable', 'string', Rule::in(['monthly', 'quarterly', 'semi_annual'])],
            'insurance_deposit_egp' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999999.99'],
            'area_sqm' => ['sometimes', 'numeric', 'gt:0', 'max:99999999.99'],
            'bedrooms' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:50'],
            'bathrooms' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:50'],
            'floor_level' => ['sometimes', 'nullable', 'integer', 'min:-5', 'max:100'],
            'total_floors' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100'],
            'finishing_type' => ['sometimes', 'nullable', 'string', Rule::enum(FinishingType::class)],
            'building_year' => ['sometimes', 'nullable', 'integer', 'min:1800', "max:{$maxBuildingYear}"],
            'street_width_meters' => ['sometimes', 'nullable', 'numeric', 'min:1', 'max:100'],
            'facade_type' => ['sometimes', 'nullable', 'string', Rule::enum(FacadeType::class)],
            'declared_legal_status' => ['sometimes', 'nullable', 'string', Rule::enum(LegalStatus::class)],
            'has_elevator' => ['sometimes', 'boolean'],
            'has_electricity_meter' => ['sometimes', 'boolean'],
            'has_water_meter' => ['sometimes', 'boolean'],
            'has_natural_gas' => ['sometimes', 'boolean'],
            'address_details_ar' => ['sometimes', 'string', 'min:5', 'max:300'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'contact_phone' => ['sometimes', 'string', 'regex:/^01[0125][0-9]{8}$/'],
            'contact_whatsapp' => ['sometimes', 'string', 'regex:/^01[0125][0-9]{8}$/'],
            'images' => ['nullable', 'array', 'max:15'],
            'images.*' => ['file', 'image', 'mimes:jpeg,png,jpg,webp', 'max:10240'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            if ($v->errors()->isNotEmpty()) {
                return;
            }

            /** @var Property|null $property */
            $property = $this->route('property');
            if (!$property instanceof Property) {
                return;
            }

            $merged = array_merge([
                'transaction_type' => $property->transaction_type?->value ?? $property->transaction_type,
                'payment_method' => $property->payment_method?->value ?? $property->payment_method,
                'rental_period' => $property->rental_period?->value ?? $property->rental_period,
                'price_egp' => $property->price_egp,
                'installment_price_egp' => $property->installment_price_egp,
                'down_payment_egp' => $property->down_payment_egp,
                'installment_period_months' => $property->installment_period_months,
                'insurance_deposit_egp' => $property->insurance_deposit_egp,
                'floor_level' => $property->floor_level,
                'total_floors' => $property->total_floors,
            ], $this->validated());

            StorePropertyRequest::validateCrossFieldInvariants($v, $merged);
        });
    }
}
