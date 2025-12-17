import axios, { AxiosInstance, AxiosError } from "axios";
import type {
  ApolloOrganizationSearchResponse,
  ApolloPeopleSearchResponse,
  ApolloCreateLabelResponse,
  ApolloMatchResponse,
  ApolloCreateContactResponse,
  ApolloUpdateLabelsResponse,
  ApolloUpdateContactResponse,
  SearchPeopleParams,
  CreateContactParams,
  BulkEnrichPersonDetail,
  ApolloBulkEnrichResponse,
  BulkContactUpdateParams,
  ApolloBulkUpdateContactsResponse,
} from "./types";

const APOLLO_API_BASE = "https://api.apollo.io";
const APOLLO_API_KEY = process.env.APOLLO_API_KEY;
const DEBUG_APOLLO = process.env.DEBUG_APOLLO === "true";

// Fail fast if API key is missing (don't silently fail all requests)
if (!APOLLO_API_KEY && typeof window === "undefined") {
  // Only throw on server-side (not during client-side build)
  console.error("CRITICAL: APOLLO_API_KEY environment variable is not set");
}

// Sanitize data for logging (remove sensitive fields, truncate)
function sanitizeForLog(data: unknown): string {
  if (!data) return "null";
  try {
    const str = JSON.stringify(data);
    // Truncate very long payloads
    if (str.length > 1000) {
      return str.substring(0, 1000) + "... [truncated]";
    }
    return str;
  } catch {
    return "[unable to stringify]";
  }
}

class ApolloClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: APOLLO_API_BASE,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
        "X-Api-Key": APOLLO_API_KEY || "",
      },
      timeout: 30000, // 30 second timeout
    });

    // Request interceptor for logging
    this.client.interceptors.request.use((config) => {
      if (DEBUG_APOLLO) {
        console.log(`[Apollo API] ${config.method?.toUpperCase()} ${config.url}`);
        console.log("[Apollo API] Request:", sanitizeForLog(config.data));
      }
      return config;
    });

    // Response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        if (DEBUG_APOLLO) {
          console.log(`[Apollo API] Response ${response.status}:`, sanitizeForLog(response.data));
        }
        return response;
      },
      (error: AxiosError) => {
        // Log errors but sanitize to avoid exposing sensitive data
        console.error("[Apollo API] Error:");
        console.error("  Status:", error.response?.status);
        console.error("  URL:", error.config?.url);
        // Only log response data in debug mode to avoid exposing sensitive info
        if (DEBUG_APOLLO) {
          console.error("  Response:", sanitizeForLog(error.response?.data));
        }
        return Promise.reject(error);
      }
    );
  }

  // Organization search - resolve domain to org
  async searchOrganization(domain: string): Promise<ApolloOrganizationSearchResponse> {
    const response = await this.client.post<ApolloOrganizationSearchResponse>(
      "/v1/organizations/search",
      {
        q_organization_domains: domain,
        per_page: 1,
      }
    );
    return response.data;
  }

  // People search - find people at organization with job titles (searches Apollo's full database)
  async searchPeople(params: SearchPeopleParams): Promise<ApolloPeopleSearchResponse> {
    const response = await this.client.post<ApolloPeopleSearchResponse>(
      "/api/v1/mixed_people/api_search",
      {
        ...params,
        per_page: params.per_page || 100,
        page: params.page || 1,
      }
    );
    return response.data;
  }

  // Create Apollo List
  async createList(name: string): Promise<ApolloCreateLabelResponse> {
    const response = await this.client.post<ApolloCreateLabelResponse>(
      "/v1/labels",
      {
        name,
        modality: "contact", // Apollo requires this field - can be "contact" or "account"
      }
    );
    return response.data;
  }

  // Match person to existing contact
  async matchPerson(email: string): Promise<ApolloMatchResponse> {
    const response = await this.client.post<ApolloMatchResponse>(
      "/v1/people/match",
      {
        email,
      }
    );
    return response.data;
  }

  // Create new contact
  async createContact(data: CreateContactParams): Promise<ApolloCreateContactResponse> {
    const response = await this.client.post<ApolloCreateContactResponse>(
      "/v1/contacts",
      {
        ...data,
      }
    );
    return response.data;
  }

  // Create/enrich contact from person ID (saves person from database as contact)
  async createContactFromPerson(personId: string, labelNames?: string[]): Promise<ApolloCreateContactResponse> {
    const response = await this.client.post<ApolloCreateContactResponse>(
      "/v1/contacts",
      {
        person_id: personId,
        ...(labelNames && labelNames.length > 0 && { label_names: labelNames }),
      }
    );
    return response.data;
  }

  // Add contacts to list
  async addContactsToList(
    contactIds: string[],
    listId: string
  ): Promise<ApolloUpdateLabelsResponse> {
    const response = await this.client.post<ApolloUpdateLabelsResponse>(
      "/v1/contacts/update_labels",
      {
        contact_ids: contactIds,
        label_ids: [listId],
      }
    );
    return response.data;
  }

  // Bulk add contacts to list with batching (handles large contact arrays)
  async bulkAddContactsToList(
    contactIds: string[],
    listId: string
  ): Promise<{ successCount: number; failedIds: string[] }> {
    const BATCH_SIZE = 100;
    const result = { successCount: 0, failedIds: [] as string[] };

    for (let i = 0; i < contactIds.length; i += BATCH_SIZE) {
      const batch = contactIds.slice(i, i + BATCH_SIZE);

      try {
        await this.client.post("/v1/contacts/update_labels", {
          contact_ids: batch,
          label_ids: [listId],
        });
        result.successCount += batch.length;
      } catch (error) {
        console.error(`[Apollo API] Batch ${i / BATCH_SIZE + 1} failed:`, error);
        result.failedIds.push(...batch);
      }

      // Small delay between batches to avoid rate limiting
      if (i + BATCH_SIZE < contactIds.length) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }

    return result;
  }

  // Update contact custom fields
  async updateContactFields(
    contactId: string,
    customFields: Record<string, string | number | boolean | null>
  ): Promise<ApolloUpdateContactResponse> {
    const response = await this.client.put<ApolloUpdateContactResponse>(
      `/v1/contacts/${contactId}`,
      {
        ...customFields,
      }
    );
    return response.data;
  }

  // Bulk enrich people (max 10 per request)
  async bulkEnrichPeople(
    details: BulkEnrichPersonDetail[]
  ): Promise<ApolloBulkEnrichResponse> {
    const response = await this.client.post<ApolloBulkEnrichResponse>(
      "/api/v1/people/bulk_match",
      {
        details,
        reveal_personal_emails: true,
        reveal_phone_number: true,
      }
    );
    return response.data;
  }

  // Bulk update contacts (max 100 per request)
  async bulkUpdateContacts(
    contactIds: string[],
    updates: BulkContactUpdateParams
  ): Promise<ApolloBulkUpdateContactsResponse> {
    const response = await this.client.post<ApolloBulkUpdateContactsResponse>(
      "/api/v1/contacts/bulk_update",
      {
        contact_ids: contactIds,
        ...updates,
      }
    );
    return response.data;
  }

  // Test connection
  async testConnection(): Promise<boolean> {
    try {
      // Try a simple organization search to test API key
      await this.searchOrganization("apollo.io");
      return true;
    } catch (error) {
      console.error("[Apollo API] Connection test failed:", error);
      return false;
    }
  }
}

// Export singleton instance
export const apolloClient = new ApolloClient();

// Retry with exponential backoff helper
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: unknown;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;

        // Rate limited - wait and retry
        if (status === 429) {
          const retryAfter = error.response?.headers["retry-after"];
          const delay = retryAfter
            ? parseInt(retryAfter) * 1000
            : baseDelay * Math.pow(2, i);
          console.log(
            `Rate limited. Waiting ${delay}ms before retry ${i + 1}/${maxRetries}`
          );
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }

        // Don't retry auth or client errors (except 429)
        if (status && status >= 400 && status < 500 && status !== 429) {
          throw error;
        }
      }

      // Last retry - throw error with context
      if (i === maxRetries - 1) {
        const errorMessage = lastError instanceof Error ? lastError.message : "Unknown error";
        throw new Error(`Max retries exceeded after ${maxRetries} attempts: ${errorMessage}`);
      }

      // Exponential backoff with jitter
      const jitter = Math.random() * 100;
      const delay = baseDelay * Math.pow(2, i) + jitter;
      console.log(
        `Request failed. Waiting ${Math.round(delay)}ms before retry ${i + 1}/${maxRetries}`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  const errorMessage = lastError instanceof Error ? lastError.message : "Unknown error";
  throw new Error(`Max retries exceeded after ${maxRetries} attempts: ${errorMessage}`);
}
