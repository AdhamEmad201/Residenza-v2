'use client';

import React, { useEffect, useState } from 'react';
import type {
  Category,
  FacadeType,
  FinishingType,
  InstallmentFrequency,
  LegalStatus,
  ListingMonetizationType,
  Location,
  MonetizationSettingsData,
  PaymentMethod,
  PaymentOption,
  PortalProperty,
  RentalPeriod,
  TransactionType,
} from '@/types/api';
import type { PortalPropertyPayload } from '@/lib/api/portal';
import type { CompanyProject, ProjectPremiumRule } from '@/types/company';
import { formatPriceEgp } from '@/lib/utils/format';
import {
  FACADE_TYPE_LABELS,
  FINISHING_TYPE_LABELS,
  LEGAL_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  RENTAL_PERIOD_LABELS,
  TRANSACTION_LABELS,
} from '@/lib/api/public';
import { Input } from '@/components/ui/Input';
import { Select, SelectOption } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api/client';
import { SohagLuxuryMap } from '@/components/map/SohagLuxuryMap';
import { compressPropertyImages } from '@/lib/utils/imageCompression';

export interface PropertyFormProps {
  mode: 'portal-create' | 'portal-edit' | 'admin-create' | 'admin-edit';
  categories: Category[];
  locations: Location[];
  projects?: CompanyProject[];
  initialData?: Partial<PortalProperty>;
  defaultPhone?: string;
  defaultWhatsapp?: string;
  isIndividualOwner?: boolean;
  canAutoPublish?: boolean;
  monetizationSettings?: MonetizationSettingsData | null;
  onSubmit: (payload: PortalPropertyPayload) => Promise<void>;
}

function flattenCategories(categories: Category[]): SelectOption[] {
  const opts: SelectOption[] = [];
  for (const cat of categories) {
    opts.push({ value: cat.id, label: cat.name_ar });
    if (cat.children && cat.children.length > 0) {
      for (const sub of cat.children) {
        opts.push({ value: sub.id, label: `— ${sub.name_ar}` });
      }
    }
  }
  return opts;
}

function flattenLocations(locations: Location[], depth = 0): SelectOption[] {
  const opts: SelectOption[] = [];
  const prefix = depth > 0 ? `${'— '.repeat(depth)}` : '';
  for (const loc of locations) {
    opts.push({ value: loc.id, label: `${prefix}${loc.name_ar}` });
    if (loc.children && loc.children.length > 0) {
      opts.push(...flattenLocations(loc.children, depth + 1));
    }
  }
  return opts;
}

export function PropertyForm({
  mode,
  categories,
  locations,
  projects = [],
  initialData,
  defaultPhone = '',
  defaultWhatsapp = '',
  isIndividualOwner = false,
  canAutoPublish = false,
  monetizationSettings = null,
  onSubmit,
}: PropertyFormProps) {
  const [projectId, setProjectId] = useState<string>(
    initialData?.project_id ? String(initialData.project_id) : ''
  );
  const [pricingMode, setPricingMode] = useState<'total' | 'per_sqm'>(
    initialData?.pricing_mode === 'per_sqm' ? 'per_sqm' : 'total'
  );
  const [basePricePerSqm, setBasePricePerSqm] = useState<string>(
    initialData?.base_price_per_sqm !== null && initialData?.base_price_per_sqm !== undefined
      ? String(initialData.base_price_per_sqm)
      : ''
  );
  const [appliedPremiumRules, setAppliedPremiumRules] = useState<ProjectPremiumRule[]>(
    initialData?.applied_premium_rules ?? []
  );
  const [gardenAreaSqm, setGardenAreaSqm] = useState<string>(
    initialData?.garden_area_sqm !== null && initialData?.garden_area_sqm !== undefined
      ? String(initialData.garden_area_sqm)
      : ''
  );
  const [roofAreaSqm, setRoofAreaSqm] = useState<string>(
    initialData?.roof_area_sqm !== null && initialData?.roof_area_sqm !== undefined
      ? String(initialData.roof_area_sqm)
      : ''
  );
  const [hasParking, setHasParking] = useState<boolean>(Boolean(initialData?.has_parking));
  const [parkingPrice, setParkingPrice] = useState<string>(
    initialData?.parking_price !== null && initialData?.parking_price !== undefined
      ? String(initialData.parking_price)
      : ''
  );
  const [maintenanceDepositPercent, setMaintenanceDepositPercent] = useState<string>(
    initialData?.maintenance_deposit_percent !== null &&
      initialData?.maintenance_deposit_percent !== undefined
      ? String(initialData.maintenance_deposit_percent)
      : ''
  );

  const selectedProject = projects.find((p) => String(p.id) === projectId) ?? null;

  const handleSelectProject = (newProjectId: string) => {
    setProjectId(newProjectId);
    const proj = projects.find((p) => String(p.id) === newProjectId) ?? null;
    if (proj) {
      if (proj.base_price_per_sqm && proj.base_price_per_sqm > 0) {
        setBasePricePerSqm(String(proj.base_price_per_sqm));
        setPricingMode('per_sqm');
      }
      setAppliedPremiumRules([]);
      if (proj.default_parking_price !== null && proj.default_parking_price !== undefined) {
        setParkingPrice(String(proj.default_parking_price));
      }
      if (
        proj.default_maintenance_rate_percent !== null &&
        proj.default_maintenance_rate_percent !== undefined
      ) {
        setMaintenanceDepositPercent(String(proj.default_maintenance_rate_percent));
      }
    }
  };

  const togglePremiumRule = (rule: ProjectPremiumRule) => {
    setAppliedPremiumRules((prev) => {
      const exists = prev.some((r) => r.label === rule.label);
      if (exists) {
        return prev.filter((r) => r.label !== rule.label);
      }
      return [...prev, rule];
    });
  };
  const individualCfg = monetizationSettings?.individual ?? {
    commission_enabled: true,
    default_commission_rate: 2.0,
    commission_terms_text:
      'أقرّ بموافقتي على عرض الوحدة مجاناً عبر إدارة منصة RESIDENZA وسداد عمولة الوساطة المتفق عليها عند إتمام البيع أو الإيجار عبر المنصة، مع إخفاء رقمي الشخصي وإظهار رقم إدارة المنصة.',
    direct_fee_enabled: true,
    direct_listing_fee: 200,
    direct_listing_duration_days: 45,
    vodafone_cash_number: '01557377655',
    instapay_handle: 'residenza@instapay',
  };
  const showIndividualMonetization =
    mode === 'portal-create' &&
    isIndividualOwner &&
    (individualCfg.commission_enabled || individualCfg.direct_fee_enabled);

  const [monetizationType, setMonetizationType] = useState<ListingMonetizationType>(
    individualCfg.commission_enabled ? 'individual_commission' : 'individual_paid'
  );
  const [commissionAgreed, setCommissionAgreed] = useState<boolean>(false);
  const [categoryId, setCategoryId] = useState<string>(
    initialData?.category_id ? String(initialData.category_id) : ''
  );
  const [locationId, setLocationId] = useState<string>(
    initialData?.location_id ? String(initialData.location_id) : ''
  );
  const [transactionType, setTransactionType] = useState<TransactionType>(
    initialData?.transaction_type || 'sale'
  );
  const initialPaymentOption: PaymentOption =
    initialData?.payment_option ||
    (initialData?.payment_method === 'installment'
      ? 'installments'
      : initialData?.payment_method === 'cash_or_installment'
        ? 'both'
        : 'cash');
  const [paymentOption, setPaymentOption] = useState<PaymentOption>(initialPaymentOption);
  const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>(
    initialData?.rental_period || 'monthly'
  );
  const [titleAr, setTitleAr] = useState<string>(initialData?.title_ar || '');
  const [descriptionAr, setDescriptionAr] = useState<string>(
    initialData?.description_ar || ''
  );
  const [priceEgp, setPriceEgp] = useState<string>(
    initialData?.price_egp !== undefined && initialData?.price_egp !== null
      ? String(initialData.price_egp)
      : ''
  );
  const [installmentPriceEgp, setInstallmentPriceEgp] = useState<string>(
    initialData?.installment_price_egp ? String(initialData.installment_price_egp) : ''
  );
  const [downPaymentEgp, setDownPaymentEgp] = useState<string>(
    initialData?.down_payment_egp !== undefined && initialData?.down_payment_egp !== null
      ? String(initialData.down_payment_egp)
      : ''
  );
  const [installmentYears, setInstallmentYears] = useState<string>(
    initialData?.installment_years
      ? String(initialData.installment_years)
      : initialData?.installment_period_months
        ? String(Math.max(1, Math.round(initialData.installment_period_months / 12)))
        : ''
  );
  const [installmentFrequency, setInstallmentFrequency] = useState<InstallmentFrequency>(
    initialData?.installment_frequency || 'monthly'
  );
  const [insuranceDepositEgp, setInsuranceDepositEgp] = useState<string>(
    initialData?.insurance_deposit_egp !== undefined &&
      initialData?.insurance_deposit_egp !== null
      ? String(initialData.insurance_deposit_egp)
      : ''
  );
  const [areaSqm, setAreaSqm] = useState<string>(
    initialData?.area_sqm !== undefined && initialData?.area_sqm !== null
      ? String(initialData.area_sqm)
      : ''
  );
  const [bedrooms, setBedrooms] = useState<string>(
    initialData?.bedrooms !== undefined && initialData?.bedrooms !== null
      ? String(initialData.bedrooms)
      : ''
  );
  const [bathrooms, setBathrooms] = useState<string>(
    initialData?.bathrooms !== undefined && initialData?.bathrooms !== null
      ? String(initialData.bathrooms)
      : ''
  );
  const [floorLevel, setFloorLevel] = useState<string>(
    initialData?.floor_level !== undefined && initialData?.floor_level !== null
      ? String(initialData.floor_level)
      : ''
  );
  const [totalFloors, setTotalFloors] = useState<string>(
    initialData?.total_floors !== undefined && initialData?.total_floors !== null
      ? String(initialData.total_floors)
      : ''
  );
  const [finishingType, setFinishingType] = useState<FinishingType | ''>(
    initialData?.finishing_type || ''
  );
  const [buildingYear, setBuildingYear] = useState<string>(
    initialData?.building_year ? String(initialData.building_year) : ''
  );
  const [streetWidthMeters, setStreetWidthMeters] = useState<string>(
    initialData?.street_width_meters ? String(initialData.street_width_meters) : ''
  );
  const [facadeType, setFacadeType] = useState<FacadeType | ''>(
    initialData?.facade_type || ''
  );
  const [declaredLegalStatus, setDeclaredLegalStatus] = useState<LegalStatus | ''>(
    initialData?.declared_legal_status || ''
  );
  const [hasElevator, setHasElevator] = useState<boolean>(
    Boolean(initialData?.has_elevator)
  );
  const [hasElectricityMeter, setHasElectricityMeter] = useState<boolean>(
    Boolean(initialData?.has_electricity_meter)
  );
  const [hasWaterMeter, setHasWaterMeter] = useState<boolean>(
    Boolean(initialData?.has_water_meter)
  );
  const [hasNaturalGas, setHasNaturalGas] = useState<boolean>(
    Boolean(initialData?.has_natural_gas)
  );
  const [addressDetailsAr, setAddressDetailsAr] = useState<string>(
    initialData?.address_details_ar || ''
  );
  const [latitude, setLatitude] = useState<number | null>(
    initialData?.latitude !== undefined && initialData?.latitude !== null
      ? Number(initialData.latitude)
      : null
  );
  const [longitude, setLongitude] = useState<number | null>(
    initialData?.longitude !== undefined && initialData?.longitude !== null
      ? Number(initialData.longitude)
      : null
  );
  const [isMapOpen, setIsMapOpen] = useState<boolean>(
    initialData?.latitude !== undefined &&
      initialData?.latitude !== null &&
      initialData?.longitude !== undefined &&
      initialData?.longitude !== null
  );
  const [contactPhone, setContactPhone] = useState<string>(
    initialData?.contact_phone || defaultPhone
  );
  const [contactWhatsapp, setContactWhatsapp] = useState<string>(
    initialData?.contact_whatsapp || defaultWhatsapp || defaultPhone
  );

  const [generalError, setGeneralError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [isCompressingImages, setIsCompressingImages] = useState<boolean>(false);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    const urls = selectedImages.map((file) => URL.createObjectURL(file));
    setImagePreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedImages]);

  const handleSelectImages = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        setImageError(`صيغة الملف (${file.name}) غير مدعومة. يُسمح فقط بـ JPG أو PNG أو WEBP.`);
        return;
      }
    }

    if (selectedImages.length + files.length > 15) {
      setImageError('الحد الأقصى للصور المرفقة هو 15 صورة للعقار الواحد.');
      return;
    }

    setIsCompressingImages(true);
    try {
      const compressed = await compressPropertyImages(files);
      for (const file of compressed) {
        if (file.size > 10 * 1024 * 1024) {
          setImageError(`حجم الصورة (${file.name}) لا يزال أكبر من 10MB بعد الضغط.`);
          return;
        }
      }
      setSelectedImages((prev) => [...prev, ...compressed].slice(0, 15));
    } catch {
      setImageError('تعذر تجهيز الصور المختارة. يرجى اختيار صور صالحة.');
    } finally {
      setIsCompressingImages(false);
    }
  };

  const handleRemoveSelectedImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const categoryOptions = flattenCategories(categories);
  const locationOptions = flattenLocations(locations);

  const isSale = transactionType === 'sale';
  const isRent = transactionType === 'rent';
  const isInstallmentOnly = isSale && paymentOption === 'installments';
  const isDualSale = isSale && paymentOption === 'both';
  const supportsInstallmentSchedule = isInstallmentOnly || isDualSale;

  const paymentMethod: PaymentMethod =
    paymentOption === 'installments'
      ? 'installment'
      : paymentOption === 'both'
        ? 'cash_or_installment'
        : 'cash';

  const parsedPrice = parseFloat(priceEgp);
  const parsedInstPrice = installmentPriceEgp ? parseFloat(installmentPriceEgp) : NaN;
  const parsedDownPayment = downPaymentEgp !== '' ? parseFloat(downPaymentEgp) : 0;
  const parsedYears = installmentYears !== '' ? parseInt(installmentYears, 10) : 0;
  const periodsPerYear =
    installmentFrequency === 'quarterly'
      ? 4
      : installmentFrequency === 'semi_annual'
        ? 2
        : 12;
  const totalPeriods = parsedYears > 0 ? parsedYears * periodsPerYear : 0;
  const baseInstallmentTotal =
    isDualSale && !isNaN(parsedInstPrice) && parsedInstPrice > 0
      ? parsedInstPrice
      : parsedPrice;
  const liveInstallmentPreview =
    supportsInstallmentSchedule &&
    totalPeriods > 0 &&
    !isNaN(baseInstallmentTotal) &&
    baseInstallmentTotal > 0 &&
    !isNaN(parsedDownPayment) &&
    parsedDownPayment >= 0 &&
    parsedDownPayment < baseInstallmentTotal
      ? Math.round((baseInstallmentTotal - parsedDownPayment) / totalPeriods)
      : null;

  const parsedAreaNum = parseFloat(areaSqm);
  const parsedBasePerSqm = parseFloat(basePricePerSqm);
  const livePremiumPercent = appliedPremiumRules.reduce((sum, r) => sum + (Number(r.percent) || 0), 0);
  const liveFinalPerSqm =
    pricingMode === 'per_sqm' && !isNaN(parsedBasePerSqm) && parsedBasePerSqm > 0
      ? Math.round(parsedBasePerSqm * (1 + livePremiumPercent / 100))
      : null;
  const liveBaseUnitTotal =
    liveFinalPerSqm !== null && !isNaN(parsedAreaNum) && parsedAreaNum > 0
      ? Math.round(liveFinalPerSqm * parsedAreaNum)
      : 0;
  const parsedGardenArea = parseFloat(gardenAreaSqm);
  const liveGardenTotal =
    pricingMode === 'per_sqm' &&
    liveFinalPerSqm !== null &&
    !isNaN(parsedGardenArea) &&
    parsedGardenArea > 0 &&
    selectedProject?.garden_price_mode &&
    selectedProject?.garden_price_value !== null &&
    selectedProject?.garden_price_value !== undefined
      ? Math.round(
          parsedGardenArea *
            (selectedProject.garden_price_mode === 'percent_of_unit_sqm'
              ? liveFinalPerSqm * (selectedProject.garden_price_value / 100)
              : selectedProject.garden_price_value)
        )
      : 0;
  const parsedRoofArea = parseFloat(roofAreaSqm);
  const liveRoofTotal =
    pricingMode === 'per_sqm' &&
    liveFinalPerSqm !== null &&
    !isNaN(parsedRoofArea) &&
    parsedRoofArea > 0 &&
    selectedProject?.roof_price_mode &&
    selectedProject?.roof_price_value !== null &&
    selectedProject?.roof_price_value !== undefined
      ? Math.round(
          parsedRoofArea *
            (selectedProject.roof_price_mode === 'percent_of_unit_sqm'
              ? liveFinalPerSqm * (selectedProject.roof_price_value / 100)
              : selectedProject.roof_price_value)
        )
      : 0;
  const liveParkingTotal = hasParking
    ? Math.max(
        0,
        Math.round(
          parkingPrice !== ''
            ? parseFloat(parkingPrice) || 0
            : selectedProject?.default_parking_price ?? 0
        )
      )
    : 0;
  const liveComputedTotal =
    pricingMode === 'per_sqm' && liveBaseUnitTotal > 0
      ? liveBaseUnitTotal + liveGardenTotal + liveRoofTotal + liveParkingTotal
      : null;
  const effectiveMaintPct =
    maintenanceDepositPercent !== ''
      ? parseFloat(maintenanceDepositPercent)
      : selectedProject?.default_maintenance_rate_percent ?? null;
  const liveEffectivePriceForMaint =
    pricingMode === 'per_sqm' ? liveComputedTotal : parseFloat(priceEgp);
  const liveMaintenanceAmount =
    effectiveMaintPct !== null &&
    !isNaN(effectiveMaintPct) &&
    effectiveMaintPct > 0 &&
    liveEffectivePriceForMaint !== null &&
    !isNaN(liveEffectivePriceForMaint) &&
    liveEffectivePriceForMaint > 0
      ? Math.round(liveEffectivePriceForMaint * (effectiveMaintPct / 100))
      : null;

  const validateAndDispatch = async (shouldSubmitForReview: boolean) => {
    setGeneralError(null);
    setFieldErrors({});

    const numPrice = pricingMode === 'per_sqm' && liveComputedTotal ? liveComputedTotal : parseFloat(priceEgp);
    const numInstPrice = installmentPriceEgp ? parseFloat(installmentPriceEgp) : null;
    const numDownPayment = downPaymentEgp !== '' ? parseFloat(downPaymentEgp) : null;
    const numYears = installmentYears ? parseInt(installmentYears, 10) : null;
    const numMonths = numYears ? numYears * 12 : null;

    if (!categoryId || !locationId) {
      setGeneralError('يرجى اختيار التصنيف العقاري والمنطقة الجغرافية في سوهاج.');
      return;
    }

    if (isNaN(numPrice) || numPrice <= 0) {
      setGeneralError('يرجى إدخال السعر الأساسي بقيمة أكبر من صفر.');
      return;
    }

    if (isSale && supportsInstallmentSchedule) {
      if (numDownPayment === null || isNaN(numDownPayment)) {
        setGeneralError('يرجى إدخال قيمة المقدم (أو 0 إذا كان بدون مقدم).');
        return;
      }
      if (!numYears || numYears < 1 || numYears > 30) {
        setGeneralError('يرجى تحديد مدة التقسيط بالسنوات (من 1 إلى 30 سنة).');
        return;
      }

      const comparisonTotal =
        isDualSale && numInstPrice !== null && !isNaN(numInstPrice) && numInstPrice > 0
          ? numInstPrice
          : numPrice;

      if (numDownPayment < 0 || numDownPayment >= comparisonTotal) {
        setGeneralError('مقدم التعاقد يجب أن يكون أكبر من أو يساوي 0 وأقل من السعر الإجمالي.');
        return;
      }
    }

    if (
      showIndividualMonetization &&
      monetizationType === 'individual_commission' &&
      !commissionAgreed
    ) {
      setGeneralError('يرجى قراءة والموافقة على اتفاقية العمولة قبل إرسال الإعلان.');
      return;
    }

    const payload: PortalPropertyPayload = {
      submit: shouldSubmitForReview,
      project_id: projectId ? Number(projectId) : null,
      category_id: Number(categoryId),
      location_id: Number(locationId),
      transaction_type: transactionType,
      payment_method: isSale ? paymentMethod : null,
      payment_option: isSale ? paymentOption : null,
      rental_period: isRent ? rentalPeriod : null,
      title_ar: titleAr.trim(),
      description_ar: descriptionAr.trim(),
      pricing_mode: pricingMode,
      price_egp: pricingMode === 'per_sqm' ? liveComputedTotal ?? numPrice : numPrice,
      base_price_per_sqm:
        pricingMode === 'per_sqm' && basePricePerSqm !== '' ? parseFloat(basePricePerSqm) : null,
      applied_premium_rules: pricingMode === 'per_sqm' ? appliedPremiumRules : [],
      garden_area_sqm: gardenAreaSqm !== '' ? parseFloat(gardenAreaSqm) : null,
      roof_area_sqm: roofAreaSqm !== '' ? parseFloat(roofAreaSqm) : null,
      has_parking: hasParking,
      parking_price: hasParking && parkingPrice !== '' ? parseFloat(parkingPrice) : null,
      maintenance_deposit_percent:
        maintenanceDepositPercent !== '' ? parseFloat(maintenanceDepositPercent) : null,
      installment_price_egp:
        isDualSale ? (numInstPrice && numInstPrice > 0 ? numInstPrice : numPrice) : null,
      down_payment_egp:
        supportsInstallmentSchedule && numDownPayment !== null ? numDownPayment : null,
      installment_period_months:
        supportsInstallmentSchedule && numMonths !== null ? numMonths : null,
      installment_years:
        supportsInstallmentSchedule && numYears !== null ? numYears : null,
      installment_frequency: supportsInstallmentSchedule ? installmentFrequency : null,
      insurance_deposit_egp:
        isRent && insuranceDepositEgp !== '' ? parseFloat(insuranceDepositEgp) : null,
      area_sqm: parseFloat(areaSqm),
      bedrooms: bedrooms !== '' ? parseInt(bedrooms, 10) : null,
      bathrooms: bathrooms !== '' ? parseInt(bathrooms, 10) : null,
      floor_level: floorLevel !== '' ? parseInt(floorLevel, 10) : null,
      total_floors: totalFloors !== '' ? parseInt(totalFloors, 10) : null,
      finishing_type: finishingType || null,
      building_year: buildingYear !== '' ? parseInt(buildingYear, 10) : null,
      street_width_meters:
        streetWidthMeters !== '' ? parseFloat(streetWidthMeters) : null,
      facade_type: facadeType || null,
      declared_legal_status: declaredLegalStatus || null,
      has_elevator: hasElevator,
      has_electricity_meter: hasElectricityMeter,
      has_water_meter: hasWaterMeter,
      has_natural_gas: hasNaturalGas,
      address_details_ar: addressDetailsAr.trim(),
      latitude: latitude !== null && longitude !== null ? latitude : null,
      longitude: latitude !== null && longitude !== null ? longitude : null,
      contact_phone: contactPhone.trim() || undefined,
      contact_whatsapp: contactWhatsapp.trim() || undefined,
      ...(showIndividualMonetization
        ? {
            listing_monetization_type: monetizationType,
            commission_agreed:
              monetizationType === 'individual_commission' ? commissionAgreed : undefined,
          }
        : {}),
      images: selectedImages.length > 0 ? selectedImages : undefined,
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload);
      setSelectedImages([]);
    } catch (error) {
      if (error instanceof ApiError) {
        setGeneralError(error.message);
        if (error.errors) {
          setFieldErrors(error.errors);
        }
      } else {
        setGeneralError('تعذر حفظ بيانات العقار. يرجى مراجعة الحقول والمحاولة مجدداً.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void validateAndDispatch(true);
      }}
      className="rounded-3xl bg-white p-6 shadow-ambient sm:p-9 space-y-8"
      noValidate
    >
      {generalError && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 p-4 text-xs font-bold text-red-700"
        >
          {generalError}
        </div>
      )}

      {/* Section 1: Classification & Geography */}
      <div className="space-y-5">
        <div>
          <span className="text-xs font-bold text-[#C59B4E]">01 · التصنيف والموقع</span>
          <h3 className="text-lg font-extrabold text-[#131E26]">
            بيانات التصنيف العقاري والنطاق الجغرافي في سوهاج
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Select
            label="التصنيف العقاري"
            required
            placeholderOption="اختر التصنيف العقاري"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            options={categoryOptions}
            error={fieldErrors.category_id?.[0]}
          />

          <Select
            label="المدينة / المركز / الحي في سوهاج"
            required
            placeholderOption="اختر الموقع داخل محافظة سوهاج"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            options={locationOptions}
            error={fieldErrors.location_id?.[0]}
          />
        </div>

        <Input
          label="عنوان العقار باللغة العربية"
          required
          placeholder="مثال: شقة فاخرة بإطلالة مفتوحة في مدينة سوهاج الجديدة"
          value={titleAr}
          onChange={(e) => setTitleAr(e.target.value)}
          error={fieldErrors.title_ar?.[0]}
        />

        <Input
          label="العنوان التفصيلي وعلامات الاستدلال"
          required
          placeholder="مثال: مدينة سوهاج الجديدة — الحي الأول — بجوار الجامعة"
          value={addressDetailsAr}
          onChange={(e) => setAddressDetailsAr(e.target.value)}
          error={fieldErrors.address_details_ar?.[0]}
        />
      </div>

      {/* Section 2: Financial Structure (UD-02 = B & OD-05 = A) */}
      <div className="rounded-3xl bg-[#FAF7F2] p-6 space-y-5">
        <div>
          <span className="text-xs font-bold text-[#C59B4E]">
            02 · الهيكلة المالية والشفافية (UD-02 = B &amp; OD-05 = A)
          </span>
          <h3 className="text-lg font-extrabold text-[#131E26]">
            نوع العرض، السعر، وشروط السداد
          </h3>
        </div>

        {/* Project Selector & Pricing Mode Toggle */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EFE7DA] bg-white p-4 sm:grid-cols-2">
          {projects.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-[#2B2B2B]">
                المشروع / الكمبوند التابع له (اختياري)
              </label>
              <select
                value={projectId}
                onChange={(e) => handleSelectProject(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CEB38F]/60 bg-[#FAF7F2] px-3.5 py-2.5 text-xs font-bold text-[#2B2B2B]"
              >
                <option value="">وحدة مستقلة (بدون مشروع)</option>
                {projects.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-[#2B2B2B]">طريقة التسعير</span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF7F2] p-1">
              <button
                type="button"
                onClick={() => setPricingMode('total')}
                className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                  pricingMode === 'total'
                    ? 'bg-[#2B2B2B] text-white'
                    : 'text-[#5C5855] hover:bg-white'
                }`}
              >
                سعر إجمالي مباشر
              </button>
              <button
                type="button"
                onClick={() => setPricingMode('per_sqm')}
                className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                  pricingMode === 'per_sqm'
                    ? 'bg-[#B08D57] text-white'
                    : 'text-[#5C5855] hover:bg-white'
                }`}
              >
                بالمتر وقواعد التميز
              </button>
            </div>
          </div>

          {pricingMode === 'per_sqm' && (
            <div className="sm:col-span-2 space-y-4 border-t border-[#EFE7DA] pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <Input
                  label="سعر المتر الأساسي (ج.م)"
                  type="number"
                  min="1"
                  value={basePricePerSqm}
                  onChange={(e) => setBasePricePerSqm(e.target.value)}
                  placeholder="20000"
                />
                <Input
                  label="مساحة الحديقة م² (اختياري)"
                  type="number"
                  min="0"
                  value={gardenAreaSqm}
                  onChange={(e) => setGardenAreaSqm(e.target.value)}
                  placeholder="0"
                />
                <Input
                  label="مساحة الرووف م² (اختياري)"
                  type="number"
                  min="0"
                  value={roofAreaSqm}
                  onChange={(e) => setRoofAreaSqm(e.target.value)}
                  placeholder="0"
                />
                <Input
                  label="وديعة الصيانة % (اختياري)"
                  type="number"
                  step="0.25"
                  min="0"
                  max="50"
                  value={maintenanceDepositPercent}
                  onChange={(e) => setMaintenanceDepositPercent(e.target.value)}
                  placeholder="8"
                />
              </div>

              {selectedProject?.premium_rules && selectedProject.premium_rules.length > 0 && (
                <div>
                  <span className="block text-xs font-bold text-[#2B2B2B]">
                    بنود التميز المطبقة من مشروع {selectedProject.name}:
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedProject.premium_rules.map((rule, idx) => {
                      const checked = appliedPremiumRules.some((r) => r.label === rule.label);
                      return (
                        <label
                          key={`${rule.label}-${idx}`}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition tabular-nums-west ${
                            checked
                              ? 'border-[#B08D57] bg-[#B08D57] text-white'
                              : 'border-[#CEB38F]/60 bg-[#FAF7F2] text-[#2B2B2B]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePremiumRule(rule)}
                            className="hidden"
                          />
                          <span>{rule.label}</span>
                          <span>(+{rule.percent}%)</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#2B2B2B]">
                  <input
                    type="checkbox"
                    checked={hasParking}
                    onChange={(e) => setHasParking(e.target.checked)}
                    className="h-4 w-4 accent-[#B08D57]"
                  />
                  <span>يشمل باركينج / جراج</span>
                </label>
                {hasParking && (
                  <div className="w-48">
                    <Input
                      label="سعر الباركينج (ج.م)"
                      type="number"
                      min="0"
                      value={parkingPrice}
                      onChange={(e) => setParkingPrice(e.target.value)}
                      placeholder="150000"
                    />
                  </div>
                )}
              </div>

              {/* Live Pricing Breakdown Preview */}
              {liveFinalPerSqm !== null && (
                <div className="rounded-2xl border border-[#B08D57]/40 bg-[#FAF7F2] p-4 space-y-2 text-xs tabular-nums-west">
                  <div className="font-extrabold text-[#9F7753]">
                    معاينة الحساب التلقائي للوحدة:
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div>
                      سعر المتر بعد التميز: <strong>{formatPriceEgp(liveFinalPerSqm)}</strong>
                    </div>
                    {liveBaseUnitTotal > 0 && (
                      <div>
                        سعر الوحدة: <strong>{formatPriceEgp(liveBaseUnitTotal)}</strong>
                      </div>
                    )}
                    {liveGardenTotal > 0 && (
                      <div>
                        الحديقة: <strong>{formatPriceEgp(liveGardenTotal)}</strong>
                      </div>
                    )}
                    {liveRoofTotal > 0 && (
                      <div>
                        الرووف: <strong>{formatPriceEgp(liveRoofTotal)}</strong>
                      </div>
                    )}
                    {liveParkingTotal > 0 && (
                      <div>
                        الباركينج: <strong>{formatPriceEgp(liveParkingTotal)}</strong>
                      </div>
                    )}
                    {liveComputedTotal !== null && (
                      <div className="font-black text-[#2B2B2B]">
                        الإجمالي النهائي: {formatPriceEgp(liveComputedTotal)}
                      </div>
                    )}
                    {liveMaintenanceAmount !== null && (
                      <div className="text-[#8A6346]">
                        وديعة الصيانة: <strong>{formatPriceEgp(liveMaintenanceAmount)}</strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Select
            label="نوع المعاملة"
            required
            value={transactionType}
            onChange={(e) => setTransactionType(e.target.value as TransactionType)}
            options={Object.entries(TRANSACTION_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            error={fieldErrors.transaction_type?.[0]}
          />

          {isSale ? (
            <div className="space-y-1.5 text-start">
              <span className="block text-xs font-bold text-[#131E26]">
                نظام السداد <span className="ms-1 text-[#C59B4E]">*</span>
              </span>
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-[#131E26]/10">
                {(
                  [
                    { value: 'cash', label: 'كاش فقط' },
                    { value: 'installments', label: 'تقسيط فقط' },
                    { value: 'both', label: 'كاش أو تقسيط' },
                  ] as const
                ).map((opt) => {
                  const active = paymentOption === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPaymentOption(opt.value)}
                      className={`cursor-pointer rounded-xl px-2 py-2.5 text-xs font-bold transition ${
                        active
                          ? 'bg-[#403E3D] text-[#FAF7F2] shadow-xs'
                          : 'text-[#5C5855] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {(fieldErrors.payment_option?.[0] || fieldErrors.payment_method?.[0]) && (
                <p className="text-xs font-semibold text-red-700">
                  {fieldErrors.payment_option?.[0] || fieldErrors.payment_method?.[0]}
                </p>
              )}
            </div>
          ) : (
            <Select
              label="دورية الإيجار"
              required
              value={rentalPeriod}
              onChange={(e) => setRentalPeriod(e.target.value as RentalPeriod)}
              options={Object.entries(RENTAL_PERIOD_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
              error={fieldErrors.rental_period?.[0]}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            type="number"
            min={1}
            step="0.01"
            required
            className="bg-white"
            label={
              isRent
                ? 'القيمة الإيجارية (ج.م)'
                : supportsInstallmentSchedule
                  ? 'إجمالي سعر الوحدة (بالتقسيط)'
                  : 'سعر البيع النقدي / الكاش (ج.م)'
            }
            placeholder="مثال: 2500000"
            suffix="ج.م"
            value={priceEgp}
            onChange={(e) => setPriceEgp(e.target.value)}
            error={fieldErrors.price_egp?.[0]}
          />

          {isDualSale && (
            <Input
              type="number"
              min={1}
              step="0.01"
              className="bg-white"
              label="سعر الكاش الفوري (اختياري — لو مختلف عن سعر التقسيط)"
              placeholder="مثال: 2950000"
              suffix="ج.م"
              hint="اتركه فارغاً إذا كان نفس السعر الإجمالي"
              value={installmentPriceEgp}
              onChange={(e) => setInstallmentPriceEgp(e.target.value)}
              error={fieldErrors.installment_price_egp?.[0]}
            />
          )}

          {isRent && (
            <Input
              type="number"
              min={0}
              step="0.01"
              className="bg-white"
              label="مبلغ التأمين (ج.م — اختياري، يقبل 0)"
              placeholder="مثال: 20000"
              suffix="ج.م"
              value={insuranceDepositEgp}
              onChange={(e) => setInsuranceDepositEgp(e.target.value)}
              error={fieldErrors.insurance_deposit_egp?.[0]}
            />
          )}
        </div>

        {supportsInstallmentSchedule && (
          <div className="space-y-4 rounded-2xl border border-[#CEB38F]/50 bg-white p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input
                type="number"
                min={0}
                step="0.01"
                required
                className="bg-[#FAF7F2]"
                label="قيمة المقدم (ج.م)"
                placeholder="مثال: 350000 أو 0"
                suffix="ج.م"
                value={downPaymentEgp}
                onChange={(e) => setDownPaymentEgp(e.target.value)}
                error={fieldErrors.down_payment_egp?.[0]}
              />

              <Input
                type="number"
                min={1}
                max={30}
                required
                className="bg-[#FAF7F2]"
                label="مدة التقسيط بالسنوات"
                placeholder="مثال: 5"
                suffix="سنة"
                value={installmentYears}
                onChange={(e) => setInstallmentYears(e.target.value)}
                error={fieldErrors.installment_years?.[0] || fieldErrors.installment_period_months?.[0]}
              />

              <Select
                label="دورية القسط"
                value={installmentFrequency}
                onChange={(e) => setInstallmentFrequency(e.target.value as InstallmentFrequency)}
                options={[
                  { value: 'monthly', label: 'شهري' },
                  { value: 'quarterly', label: 'ربع سنوي (كل 3 أشهر)' },
                  { value: 'semi_annual', label: 'نصف سنوي (كل 6 أشهر)' },
                ]}
                error={fieldErrors.installment_frequency?.[0]}
              />
            </div>

            {liveInstallmentPreview !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F3EAD8] px-4 py-3 text-xs tabular-nums-west">
                <span className="font-bold text-[#403E3D]">
                  القسط التقديري المحسوب تلقائياً:
                </span>
                <span className="rounded-full bg-[#9F7753] px-4 py-1 text-sm font-extrabold text-white">
                  {new Intl.NumberFormat('en-US').format(liveInstallmentPreview)} ج.م /{' '}
                  {installmentFrequency === 'quarterly'
                    ? 'ربع سنوي'
                    : installmentFrequency === 'semi_annual'
                      ? 'نصف سنوي'
                      : 'شهرياً'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 3: Architectural & Physical Specifications */}
      <div className="space-y-5">
        <div>
          <span className="text-xs font-bold text-[#C59B4E]">03 · المواصفات الهندسية</span>
          <h3 className="text-lg font-extrabold text-[#131E26]">
            المساحة، التقسيم الداخلي، والموقف القانوني
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Input
            type="number"
            min={1}
            step="0.01"
            required
            label="المساحة الإجمالية (م²)"
            placeholder="مثال: 185"
            suffix="م²"
            value={areaSqm}
            onChange={(e) => setAreaSqm(e.target.value)}
            error={fieldErrors.area_sqm?.[0]}
          />

          <Input
            type="number"
            min={0}
            max={50}
            label="عدد غرف النوم"
            placeholder="مثال: 3"
            value={bedrooms}
            onChange={(e) => setBedrooms(e.target.value)}
            error={fieldErrors.bedrooms?.[0]}
          />

          <Input
            type="number"
            min={0}
            max={50}
            label="عدد الحمامات"
            placeholder="مثال: 2"
            value={bathrooms}
            onChange={(e) => setBathrooms(e.target.value)}
            error={fieldErrors.bathrooms?.[0]}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
          <Input
            type="number"
            min={-5}
            max={100}
            label="رقم الطابق (0 للأرضي)"
            placeholder="مثال: 4"
            value={floorLevel}
            onChange={(e) => setFloorLevel(e.target.value)}
            error={fieldErrors.floor_level?.[0]}
          />

          <Input
            type="number"
            min={1}
            max={100}
            label="إجمالي طوابق العقار"
            placeholder="مثال: 11"
            value={totalFloors}
            onChange={(e) => setTotalFloors(e.target.value)}
            error={fieldErrors.total_floors?.[0]}
          />

          <Input
            type="number"
            min={1800}
            max={2035}
            label="سنة البناء"
            placeholder="مثال: 2024"
            value={buildingYear}
            onChange={(e) => setBuildingYear(e.target.value)}
            error={fieldErrors.building_year?.[0]}
          />

          <Input
            type="number"
            min={1}
            max={100}
            step="0.5"
            label="عرض الشارع (متر)"
            placeholder="مثال: 16"
            suffix="م"
            value={streetWidthMeters}
            onChange={(e) => setStreetWidthMeters(e.target.value)}
            error={fieldErrors.street_width_meters?.[0]}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Select
            label="مستوى التشطيب"
            placeholderOption="غير محدد"
            value={finishingType}
            onChange={(e) => setFinishingType(e.target.value as FinishingType | '')}
            options={Object.entries(FINISHING_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            error={fieldErrors.finishing_type?.[0]}
          />

          <Select
            label="اتجاه الواجهة"
            placeholderOption="غير محدد"
            value={facadeType}
            onChange={(e) => setFacadeType(e.target.value as FacadeType | '')}
            options={Object.entries(FACADE_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            error={fieldErrors.facade_type?.[0]}
          />

          <Select
            label="الموقف القانوني المصرّح به"
            placeholderOption="غير محدد"
            value={declaredLegalStatus}
            onChange={(e) => setDeclaredLegalStatus(e.target.value as LegalStatus | '')}
            options={Object.entries(LEGAL_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            error={fieldErrors.declared_legal_status?.[0]}
          />
        </div>

        {/* Utilities Checkboxes */}
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          {[
            {
              label: 'مصعد كهربائي',
              checked: hasElevator,
              onChange: setHasElevator,
            },
            {
              label: 'عداد كهرباء مستقل',
              checked: hasElectricityMeter,
              onChange: setHasElectricityMeter,
            },
            {
              label: 'عداد مياه',
              checked: hasWaterMeter,
              onChange: setHasWaterMeter,
            },
            {
              label: 'غاز طبيعي',
              checked: hasNaturalGas,
              onChange: setHasNaturalGas,
            },
          ].map((util) => (
            <label
              key={util.label}
              className={`flex cursor-pointer items-center gap-2.5 rounded-2xl p-3.5 text-xs font-bold transition ${
                util.checked
                  ? 'bg-[#131E26] text-white'
                  : 'bg-[#FAF7F2] text-[#131E26] hover:bg-[#F3EDE2]'
              }`}
            >
              <input
                type="checkbox"
                checked={util.checked}
                onChange={(e) => util.onChange(e.target.checked)}
                className="h-4 w-4 accent-[#C59B4E]"
              />
              <span>{util.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Section 4: Narrative Description & Contact Info */}
      <div className="space-y-5">
        <div className="space-y-1.5 text-start">
          <label
            htmlFor="prop-desc-ar"
            className="block text-xs font-bold text-[#131E26]"
          >
            الوصف التفصيلي للعقار (10 أحرف على الأقل){' '}
            <span className="ms-1 text-[#C59B4E]">*</span>
          </label>
          <textarea
            id="prop-desc-ar"
            rows={5}
            required
            placeholder="اشرح تفاصيل التقسيم الداخلي، الإطلالة، المرافق القريبة، وتفاصيل خطة الدفع..."
            value={descriptionAr}
            onChange={(e) => setDescriptionAr(e.target.value)}
            className="w-full rounded-2xl bg-[#FAF7F2] p-4 text-sm text-[#131E26] ring-1 ring-[#131E26]/10 placeholder:text-[#78828A] transition-all focus:bg-white focus:ring-2 focus:ring-[#C59B4E] focus:outline-none"
          />
          {fieldErrors.description_ar?.[0] && (
            <p className="text-xs font-semibold text-red-700">
              {fieldErrors.description_ar[0]}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Input
            label="رقم هاتف التواصل على الإعلان"
            dir="ltr"
            placeholder="010xxxxxxxx"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            error={fieldErrors.contact_phone?.[0]}
          />

          <Input
            label="رقم واتساب للتواصل المباشر"
            dir="ltr"
            placeholder="010xxxxxxxx"
            value={contactWhatsapp}
            onChange={(e) => setContactWhatsapp(e.target.value)}
            error={fieldErrors.contact_whatsapp?.[0]}
          />
        </div>

        {/* Section 5: Optional Map Coordinates Picker */}
        <div className="overflow-hidden rounded-3xl border border-[#CEB38F]/50 bg-[#FAF7F2]/60">
          <button
            type="button"
            onClick={() => setIsMapOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start transition hover:bg-[#F3EAD8]/60"
          >
            <div className="space-y-0.5">
              <span className="block text-sm font-bold text-[#403E3D]">
                تحديد الموقع على الخريطة (اختياري)
              </span>
              <span className="block text-xs text-[#5C5855]">
                {latitude !== null && longitude !== null
                  ? `تم تحديد الإحداثيات بنجاح (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`
                  : 'أضف نقطة العقار على خريطة سوهاج لظهوره في الخريطة التفاعلية وتسهيل الوصول إليه'}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CEB38F]/60 bg-white px-3.5 py-1.5 text-xs font-bold text-[#9F7753]">
              {isMapOpen ? 'إخفاء الخريطة' : 'فتح الخريطة'}
            </span>
          </button>

          {isMapOpen && (
            <div className="motion-reveal-down border-t border-[#CEB38F]/40 bg-white p-4 sm:p-5">
              <SohagLuxuryMap
                mode="picker"
                latitude={latitude}
                longitude={longitude}
                onChange={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
                heightClassName="h-[360px]"
              />
              {(fieldErrors.latitude?.[0] || fieldErrors.longitude?.[0]) && (
                <p className="mt-2 text-xs font-semibold text-red-700">
                  {fieldErrors.latitude?.[0] || fieldErrors.longitude?.[0]}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Section 6: Property Images Upload (Client-side compressed) */}
        {(mode === 'portal-create' || mode === 'portal-edit') && (
          <div className="space-y-4 rounded-3xl border border-[#CEB38F]/50 bg-[#FAF7F2]/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="block text-sm font-bold text-[#403E3D]">
                  صور العقار (اختياري — حتى 15 صورة)
                </span>
                <span className="block text-xs text-[#5C5855]">
                  يتم ضغط الصور تلقائياً قبل الرفع (JPG, PNG, WEBP — حتى 10MB للصورة).
                </span>
              </div>

              <label className="cursor-pointer rounded-full border border-[#CEB38F] bg-white px-5 py-2 text-xs font-bold text-[#403E3D] shadow-2xs transition hover:bg-[#9F7753] hover:text-white">
                {isCompressingImages ? 'جاري تجهيز الصور...' : '+ اختيار صور العقار'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={isCompressingImages || isSubmitting}
                  onChange={(e) => void handleSelectImages(e)}
                  className="hidden"
                />
              </label>
            </div>

            {imageError && (
              <p className="rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
                {imageError}
              </p>
            )}

            {(fieldErrors.images?.[0] || fieldErrors['images.0']?.[0]) && (
              <p className="rounded-xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
                {fieldErrors.images?.[0] || fieldErrors['images.0']?.[0]}
              </p>
            )}

            {imagePreviews.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {imagePreviews.map((src, idx) => (
                  <div
                    key={`${src}-${idx}`}
                    className="group relative aspect-4/3 overflow-hidden rounded-2xl border border-[#CEB38F]/60 bg-white"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`معاينة صورة ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSelectedImage(idx)}
                      aria-label="إزالة الصورة"
                      className="absolute end-1.5 top-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#403E3D]/90 text-xs font-bold text-white transition hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-white"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 7: Individual Owner Dual Monetization Selection */}
      {showIndividualMonetization && (
        <div className="rounded-3xl border border-[#B08D57]/45 bg-[#FAF7F2] p-6 space-y-5">
          <div>
            <span className="inline-block rounded-full bg-[#2B2B2B] px-3 py-0.5 text-[11px] font-extrabold text-[#EFE7DA]">
              خيارات نشر الملاك الأفراد
            </span>
            <h3 className="mt-2 text-lg font-extrabold text-[#2B2B2B]">
              اختر طريقة نشر إعلانك على ريزيدنزا
            </h3>
            <p className="mt-1 text-xs text-[#5C5855]">
              يمكنك العرض مجاناً بالعمولة عبر إدارة المنصة أو النشر المباشر برقمك الشخصي مقابل رسوم رمزية.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {individualCfg.commission_enabled && (
              <label
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-5 transition ${
                  monetizationType === 'individual_commission'
                    ? 'border-[#B08D57] bg-white shadow-sm'
                    : 'border-[#EFE7DA] bg-white/70 hover:border-[#CEB38F]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="listing_monetization_type"
                    value="individual_commission"
                    checked={monetizationType === 'individual_commission'}
                    onChange={() => setMonetizationType('individual_commission')}
                    className="mt-1 h-4 w-4 accent-[#B08D57]"
                  />
                  <div>
                    <span className="inline-block rounded-full bg-[#E8F6EF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#136F48]">
                      مجاناً الآن
                    </span>
                    <h4 className="mt-1.5 text-sm font-extrabold text-[#2B2B2B] tabular-nums-west">
                      عرض مجاني بنظام العمولة عبر إدارة المنصة ({individualCfg.default_commission_rate}%)
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5855]">
                      يتم إخفاء رقمك الشخصي بالكامل عن الجمهور وتتولى إدارة منصة RESIDENZA استقبال الاستفسارات وتصفية المشترين الجادين، وتُدفع العمولة فقط عند إتمام البيع.
                    </p>
                  </div>
                </div>
              </label>
            )}

            {individualCfg.direct_fee_enabled && (
              <label
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border-2 p-5 transition ${
                  monetizationType === 'individual_paid'
                    ? 'border-[#B08D57] bg-white shadow-sm'
                    : 'border-[#EFE7DA] bg-white/70 hover:border-[#CEB38F]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="listing_monetization_type"
                    value="individual_paid"
                    checked={monetizationType === 'individual_paid'}
                    onChange={() => setMonetizationType('individual_paid')}
                    className="mt-1 h-4 w-4 accent-[#B08D57]"
                  />
                  <div>
                    <span className="inline-block rounded-full bg-[#EFE7DA] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2B2B2B]">
                      0% عمولة بيع
                    </span>
                    <h4 className="mt-1.5 text-sm font-extrabold text-[#2B2B2B] tabular-nums-west">
                      عرض مباشر برقمك الشخصي مقابل رسوم نشر ({individualCfg.direct_listing_fee} ج.م لمدة {individualCfg.direct_listing_duration_days} يوم)
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5C5855]">
                      يظهر رقمك وواتسابك مباشرة للمشترين بدون أي عمولة بيع. بعد الإرسال ستظهر لك بيانات التحويل عبر فودافون كاش وInstaPay لتفعيل الإعلان فوراً.
                    </p>
                  </div>
                </div>
              </label>
            )}
          </div>

          {monetizationType === 'individual_commission' && individualCfg.commission_enabled && (
            <div className="rounded-2xl border border-[#CEB38F]/60 bg-white p-4 space-y-3">
              <p className="text-xs leading-relaxed text-[#403E3D]">
                <strong className="text-[#2B2B2B]">اتفاقية الوساطة والعمولة:</strong>{' '}
                {individualCfg.commission_terms_text}
              </p>
              <label className="flex cursor-pointer items-start gap-2.5 text-xs font-extrabold text-[#2B2B2B]">
                <input
                  type="checkbox"
                  checked={commissionAgreed}
                  onChange={(e) => setCommissionAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#B08D57]"
                  required
                />
                <span>
                  أوافق على شروط عرض العقار مجاناً بنظام العمولة ({individualCfg.default_commission_rate}%) وإخفاء رقمي الشخصي لصالح إدارة منصة RESIDENZA.
                </span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Submit Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4">
        {mode === 'portal-create' && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            isLoading={isSubmitting}
            onClick={() => void validateAndDispatch(false)}
          >
            حفظ كمسودة (بدون إرسال)
          </Button>
        )}

        <Button type="submit" variant="gold" size="lg" isLoading={isSubmitting}>
          {mode === 'portal-create'
            ? canAutoPublish
              ? 'نشر العقار الآن'
              : 'حفظ وإرسال للمراجعة'
            : mode === 'admin-create'
              ? 'نشر العقار مباشرة الآن (OD-01)'
              : 'حفظ التعديلات'}
        </Button>
      </div>
    </form>
  );
}
