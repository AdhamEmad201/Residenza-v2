import { api, API_BASE_URL, ApiError, ensureCsrfCookie, getCookie } from '@/lib/api/client';
import type {
  ApiResponse,
  AvailabilityStatus,
  DocumentType,
  FacadeType,
  FinishingType,
  InstallmentFrequency,
  LegalStatus,
  ModerationStatus,
  PaymentMethod,
  PaymentOption,
  PortalProperty,
  PropertyDocument,
  PropertyImage,
  PropertyVideo,
  RentalPeriod,
  TransactionType,
  UpdateProfilePayload,
  User,
} from '@/types/api';
import type { CompanyProfile, CompanyProject } from '@/types/company';

export interface PortalPropertyPayload {
  submit?: boolean;
  project_id?: number | null;
  category_id: number;
  location_id: number;
  transaction_type: TransactionType;
  payment_method?: PaymentMethod | null;
  payment_option?: PaymentOption | null;
  rental_period?: RentalPeriod | null;
  title_ar: string;
  description_ar: string;
  price_egp?: number | string | null;
  pricing_mode?: 'total' | 'per_sqm';
  base_price_per_sqm?: number | string | null;
  applied_premium_rules?: Array<{ label: string; percent: number }>;
  garden_area_sqm?: number | string | null;
  garden_price_total?: number | string | null;
  roof_area_sqm?: number | string | null;
  roof_price_total?: number | string | null;
  has_parking?: boolean;
  parking_price?: number | string | null;
  maintenance_deposit_percent?: number | string | null;
  installment_price_egp?: number | string | null;
  down_payment_egp?: number | string | null;
  installment_period_months?: number | null;
  installment_years?: number | null;
  installment_frequency?: InstallmentFrequency | null;
  insurance_deposit_egp?: number | string | null;
  area_sqm: number | string;
  bedrooms?: number | null;
  bathrooms?: number | null;
  floor_level?: number | null;
  total_floors?: number | null;
  finishing_type?: FinishingType | null;
  building_year?: number | null;
  street_width_meters?: number | string | null;
  facade_type?: FacadeType | null;
  declared_legal_status?: LegalStatus | null;
  has_elevator?: boolean;
  has_electricity_meter?: boolean;
  has_water_meter?: boolean;
  has_natural_gas?: boolean;
  address_details_ar: string;
  latitude?: number | null;
  longitude?: number | null;
  contact_phone?: string;
  contact_whatsapp?: string;
  listing_monetization_type?: 'company_plan' | 'individual_commission' | 'individual_paid';
  commission_agreed?: boolean;
  images?: File[];
}

export interface PortalPropertiesQuery {
  moderation_status?: ModerationStatus | '';
  availability_status?: AvailabilityStatus | '';
  page?: number;
  per_page?: number;
}

function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v).trim());
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function updatePortalProfile(
  payload: UpdateProfilePayload
): Promise<ApiResponse<User>> {
  return api.put<User>('/portal/profile', payload);
}

export async function getPortalProperties(
  query: PortalPropertiesQuery = {}
): Promise<ApiResponse<PortalProperty[]>> {
  const qs = buildQuery({
    moderation_status: query.moderation_status,
    availability_status: query.availability_status,
    page: query.page,
    per_page: query.per_page,
  });
  return api.get<PortalProperty[]>(`/portal/properties${qs}`);
}

export async function getPortalProperty(
  propertyId: number | string
): Promise<ApiResponse<PortalProperty>> {
  return api.get<PortalProperty>(`/portal/properties/${propertyId}`);
}

function buildPropertyFormData(
  payload: Partial<PortalPropertyPayload>,
  isPatch = false
): FormData {
  const formData = new FormData();
  if (isPatch) {
    formData.append('_method', 'PATCH');
  }

  for (const [key, value] of Object.entries(payload)) {
    if (key === 'images' || value === undefined || value === null) {
      continue;
    }
    if (typeof value === 'boolean') {
      formData.append(key, value ? '1' : '0');
    } else if (Array.isArray(value) || typeof value === 'object') {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value));
    }
  }

  if (payload.images && payload.images.length > 0) {
    for (const file of payload.images) {
      formData.append('images[]', file);
    }
  }

  return formData;
}

export async function createPortalProperty(
  payload: PortalPropertyPayload
): Promise<ApiResponse<PortalProperty>> {
  if (payload.images && payload.images.length > 0) {
    return api.post<PortalProperty>(
      '/portal/properties',
      buildPropertyFormData(payload, false)
    );
  }
  return api.post<PortalProperty>('/portal/properties', payload);
}

export async function updatePortalProperty(
  propertyId: number | string,
  payload: Partial<PortalPropertyPayload>
): Promise<ApiResponse<PortalProperty>> {
  if (payload.images && payload.images.length > 0) {
    return api.post<PortalProperty>(
      `/portal/properties/${propertyId}`,
      buildPropertyFormData(payload, true)
    );
  }
  return api.put<PortalProperty>(`/portal/properties/${propertyId}`, payload);
}

export async function submitPortalProperty(
  propertyId: number | string
): Promise<ApiResponse<PortalProperty>> {
  return api.post<PortalProperty>(`/portal/properties/${propertyId}/submit`);
}

export async function resubmitPortalProperty(
  propertyId: number | string
): Promise<ApiResponse<PortalProperty>> {
  return api.post<PortalProperty>(`/portal/properties/${propertyId}/resubmit`);
}

export async function updatePortalPropertyAvailability(
  propertyId: number | string,
  availability_status: AvailabilityStatus
): Promise<ApiResponse<PortalProperty>> {
  return api.patch<PortalProperty>(`/portal/properties/${propertyId}/availability`, {
    availability_status,
  });
}

export async function deletePortalProperty(
  propertyId: number | string
): Promise<ApiResponse<null>> {
  return api.delete<null>(`/portal/properties/${propertyId}`);
}

export async function uploadPortalPropertyImages(
  propertyId: number | string,
  files: File[]
): Promise<ApiResponse<PropertyImage[]>> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('images[]', file);
  }
  return api.post<PropertyImage[]>(`/portal/properties/${propertyId}/images`, formData);
}

export async function setPortalPrimaryImage(
  propertyId: number | string,
  imageId: number | string
): Promise<ApiResponse<PropertyImage>> {
  return api.patch<PropertyImage>(
    `/portal/properties/${propertyId}/images/${imageId}/primary`
  );
}

export async function deletePortalPropertyImage(
  propertyId: number | string,
  imageId: number | string
): Promise<ApiResponse<null>> {
  return api.delete<null>(`/portal/properties/${propertyId}/images/${imageId}`);
}

export async function uploadPortalPropertyDocument(
  propertyId: number | string,
  documentType: DocumentType,
  file: File
): Promise<ApiResponse<PropertyDocument>> {
  const formData = new FormData();
  formData.append('document_type', documentType);
  formData.append('document', file);
  return api.post<PropertyDocument>(`/portal/properties/${propertyId}/documents`, formData);
}

export async function deletePortalPropertyDocument(
  propertyId: number | string,
  documentId: number | string
): Promise<ApiResponse<null>> {
  return api.delete<null>(`/portal/properties/${propertyId}/documents/${documentId}`);
}

export async function uploadPortalPropertyVideo(
  propertyId: number | string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<ApiResponse<{ video: PropertyVideo; videos: PropertyVideo[]; moderation_status: string }>> {
  if (!getCookie('XSRF-TOKEN')) {
    await ensureCsrfCookie();
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${API_BASE_URL}/portal/properties/${propertyId}/videos`;

    xhr.open('POST', url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    const xsrf = getCookie('XSRF-TOKEN');
    if (xsrf) {
      xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onerror = () => {
      reject(new ApiError('تعذر الاتصال بالخادم أثناء رفع الفيديو.', 0, 'NETWORK_ERROR'));
    };

    xhr.onload = () => {
      let parsed: ApiResponse<{ video: PropertyVideo; videos: PropertyVideo[]; moderation_status: string }> | null = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.success) {
        resolve(parsed);
        return;
      }

      reject(
        new ApiError(
          parsed?.message || `فشل رفع الفيديو (HTTP ${xhr.status})`,
          xhr.status,
          parsed?.error_code || 'VIDEO_UPLOAD_FAILED',
          parsed?.errors
        )
      );
    };

    const formData = new FormData();
    formData.append('video', file);
    xhr.send(formData);
  });
}

export async function deletePortalPropertyVideo(
  propertyId: number | string,
  videoId: string
): Promise<ApiResponse<{ videos: PropertyVideo[]; moderation_status: string }>> {
  return api.delete<{ videos: PropertyVideo[]; moderation_status: string }>(
    `/portal/properties/${propertyId}/videos/${encodeURIComponent(videoId)}`
  );
}

export function getDocumentDownloadUrl(documentId: number | string): string {
  const base = API_BASE_URL.endsWith('/api/v1')
    ? API_BASE_URL
    : `${API_BASE_URL.replace(/\/+$/, '')}/api/v1`;
  return `${base}/documents/${documentId}/download`;
}

export async function getMyCompany(): Promise<ApiResponse<CompanyProfile | null>> {
  return api.get<CompanyProfile | null>('/my-company');
}

export async function upsertMyCompany(
  formData: FormData
): Promise<ApiResponse<CompanyProfile>> {
  return api.post<CompanyProfile>('/my-company', formData);
}

export async function createMyCompanyProject(
  formData: FormData
): Promise<ApiResponse<CompanyProject>> {
  return api.post<CompanyProject>('/my-company/projects', formData);
}

export async function updateMyCompanyProject(
  projectId: number | string,
  formData: FormData
): Promise<ApiResponse<CompanyProject>> {
  return api.post<CompanyProject>(`/my-company/projects/${projectId}`, formData);
}

export async function deleteMyCompanyProject(
  projectId: number | string
): Promise<ApiResponse<null>> {
  return api.delete<null>(`/my-company/projects/${projectId}`);
}
