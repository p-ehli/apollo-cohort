// Apollo API Response Types

export interface ApolloOrganization {
  id: string;
  name: string;
  website_url: string;
  primary_domain: string;
  [key: string]: any;
}

export interface ApolloOrganizationSearchResponse {
  organizations: ApolloOrganization[];
  pagination: {
    page: number;
    per_page: number;
    total_entries: number;
    total_pages: number;
  };
}

export interface ApolloPerson {
  id: string;
  first_name: string;
  last_name: string;
  name: string;
  linkedin_url?: string;
  title?: string;
  email?: string;
  organization?: {
    id: string;
    name: string;
    website_url?: string;
    primary_domain?: string;
  };
  [key: string]: any;
}

export interface ApolloPeopleSearchResponse {
  people: ApolloPerson[];
  pagination: {
    page: number;
    per_page: number;
    total_entries: number;
    total_pages: number;
  };
}

export interface ApolloLabel {
  id: string;
  name: string;
  created_at: string;
  [key: string]: any;
}

export interface ApolloCreateLabelResponse {
  label: ApolloLabel;
}

export interface ApolloContact {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  title?: string;
  organization_name?: string;
  label_ids?: string[];
  [key: string]: any;
}

export interface ApolloMatchResponse {
  contact: ApolloContact | null;
  person: ApolloPerson | null;
}

export interface ApolloCreateContactResponse {
  contact: ApolloContact;
}

export interface ApolloUpdateLabelsResponse {
  contacts: ApolloContact[];
}

export interface ApolloUpdateContactResponse {
  contact: ApolloContact;
}

// Request types
export interface SearchPeopleParams {
  organization_ids?: string[];
  q_organization_domains_list?: string[];
  person_titles?: string[];
  include_similar_titles?: boolean;
  contact_email_status?: string[];
  per_page?: number;
  page?: number;
}

export interface CreateContactParams {
  first_name: string;
  last_name: string;
  email?: string;
  title?: string;
  organization_name?: string;
}

// Bulk Enrichment Types
export interface BulkEnrichPersonDetail {
  first_name?: string;
  last_name?: string;
  name?: string;
  email?: string;
  organization_name?: string;
  domain?: string;
  linkedin_url?: string;
}

export interface ApolloPhoneNumber {
  raw_number: string;
  sanitized_number?: string;
  type: string;
  position?: number;
  status?: string;
}

export interface ApolloBulkMatchResult {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  email_status?: string;
  personal_emails?: string[];
  phone_numbers?: ApolloPhoneNumber[];
  title?: string;
  organization?: ApolloOrganization;
  linkedin_url?: string;
  matched: boolean;
  [key: string]: any;
}

export interface ApolloBulkEnrichResponse {
  status: string;
  matches: ApolloBulkMatchResult[];
}

// Bulk Update Types
export interface BulkContactUpdateParams {
  label_ids?: string[];
  owner_id?: string;
  account_id?: string;
}

export interface ApolloBulkUpdateContactsResponse {
  contacts: ApolloContact[];
  status: string;
}
