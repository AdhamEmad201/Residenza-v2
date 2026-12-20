import type { PublicProperty } from '@/types/api';

export interface CompanySummary {
  id: number;
  name: string;
  slug: string;
  logo_path: string | null;
  logo_url?: string | null;
  is_verified: boolean;
  accent_color?: string | null;
}

export type ProjectType = 'compound' | 'mall' | 'tower' | 'other';
export type AddonPriceMode = 'percent_of_unit_sqm' | 'fixed_per_sqm';

export interface ProjectPremiumRule {
  label: string;
  percent: number;
}

export interface CompanyProject {
  id: number;
  company_id: number;
  name: string;
  slug: string;
  type?: ProjectType;
  location: string;
  area_id?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  description: string | null;
  cover_path: string | null;
  cover_url?: string | null;
  logo_path?: string | null;
  logo_url?: string | null;
  masterplan_path?: string | null;
  masterplan_url?: string | null;
  base_price_per_sqm?: number | null;
  premium_rules?: ProjectPremiumRule[];
  garden_price_mode?: AddonPriceMode | null;
  garden_price_value?: number | null;
  roof_price_mode?: AddonPriceMode | null;
  roof_price_value?: number | null;
  default_parking_price?: number | null;
  default_maintenance_rate_percent?: number | null;
  units_count?: number;
  min_price_per_sqm?: number | null;
  min_total_price?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CompanyProfile extends CompanySummary {
  user_id: number;
  cover_path: string | null;
  cover_url?: string | null;
  bio: string | null;
  address: string | null;
  whatsapp: string | null;
  phone: string | null;
  accent_color: string;
  properties_count?: number;
  projects_count?: number;
  projects?: CompanyProject[];
  created_at?: string;
  updated_at?: string;
}

export interface CompanyStorefrontResponse {
  company: CompanyProfile;
  properties: PublicProperty[];
  properties_meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface PublicProjectResponse {
  project: CompanyProject;
  company: CompanyProfile | null;
  properties: PublicProperty[];
}
