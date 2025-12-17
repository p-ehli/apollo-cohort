import { apolloClient, retryWithBackoff } from "../client";
import { db, getJobTitles, createCohortRun, updateCohortRun, createBrandLog } from "@/lib/db";
import type { ApolloPerson, BulkEnrichPersonDetail } from "../types";
import axios from "axios";

// Helper to extract error message from unknown error
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

// Check if error is a conflict/duplicate error (status 409 or similar)
function isConflictError(error: unknown): boolean {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    // 409 Conflict, 422 Unprocessable (often used for duplicates)
    return status === 409 || status === 422;
  }
  return false;
}

// Batch size constants
const BULK_ENRICH_BATCH_SIZE = 10;
const BULK_UPDATE_BATCH_SIZE = 100;
const INTER_BATCH_DELAY_MS = 200;

// Utility to chunk arrays into batches
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Create a unique identifier for a person based on available data
function createPersonIdentifier(person: { first_name?: string; last_name?: string; linkedin_url?: string }): string {
  // Prefer linkedin_url as primary identifier, fallback to name
  if (person.linkedin_url) {
    return person.linkedin_url.toLowerCase();
  }
  return `${(person.first_name || "").toLowerCase()}|${(person.last_name || "").toLowerCase()}`;
}

// Batch enrich people and return Set of enriched person identifiers
async function enrichPeopleInBatches(
  people: ApolloPerson[]
): Promise<Set<string>> {
  const batches = chunkArray(people, BULK_ENRICH_BATCH_SIZE);
  const enrichedIdentifiers = new Set<string>();

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const details: BulkEnrichPersonDetail[] = batch.map((person) => ({
      first_name: person.first_name,
      last_name: person.last_name,
      organization_name: person.organization?.name,
      domain: person.organization?.primary_domain,
      linkedin_url: person.linkedin_url,
    }));

    try {
      const response = await retryWithBackoff(() =>
        apolloClient.bulkEnrichPeople(details)
      );

      // Track successfully enriched people (those with email or phone data)
      for (const match of response.matches) {
        if (match.matched && (match.email || match.personal_emails?.length || match.phone_numbers?.length)) {
          enrichedIdentifiers.add(createPersonIdentifier(match));
        }
      }

      const enrichedCount = response.matches.filter(
        (m) => m.matched && (m.email || m.personal_emails?.length || m.phone_numbers?.length)
      ).length;
      console.log(`[Bulk Enrich] Batch ${i + 1}/${batches.length}: ${enrichedCount}/${batch.length} people enriched with contact info`);
    } catch (error) {
      console.error(`[Bulk Enrich] Batch ${i + 1}/${batches.length} failed:`, error);
    }

    // Rate limiting delay between batches
    if (i < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, INTER_BATCH_DELAY_MS));
    }
  }

  return enrichedIdentifiers;
}

// Batch update contacts with list and persona tags
async function updateContactsInBatches(
  contactIds: string[],
  labelIds: string[]
): Promise<{ successCount: number; failedIds: string[] }> {
  const batches = chunkArray(contactIds, BULK_UPDATE_BATCH_SIZE);
  const result = { successCount: 0, failedIds: [] as string[] };

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];

    try {
      const response = await retryWithBackoff(() =>
        apolloClient.bulkUpdateContacts(batch, { label_ids: labelIds })
      );
      result.successCount += response.contacts?.length || batch.length;
      console.log(`[Bulk Update] Batch ${i + 1}/${batches.length}: Updated ${batch.length} contacts`);
    } catch (error) {
      console.error(`[Bulk Update] Batch ${i + 1}/${batches.length} failed:`, error);
      result.failedIds.push(...batch);
    }

    // Rate limiting delay between batches
    if (i < batches.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, INTER_BATCH_DELAY_MS));
    }
  }

  return result;
}

interface BuildCohortParams {
  cohort_name: string;
  brands: Array<{ name: string; domain: string }>;
  job_title_ids: number[];
}

interface BuildResult {
  run_id: number;
  cohort_name: string;
  list_id: string;
  total_contacts: number;
  brands_processed: number;
  status: "completed" | "failed";
  errors: string[];
}

export async function buildCohort(params: BuildCohortParams): Promise<BuildResult> {
  const { cohort_name, brands, job_title_ids } = params;

  // Get job title strings from IDs
  const allTitles = getJobTitles();
  const selectedTitles = allTitles.filter((t) => job_title_ids.includes(t.id));
  const titleStrings = selectedTitles.map((t) => t.title);

  console.log(`[Build Cohort] Starting build for "${cohort_name}"`);
  console.log(`[Build Cohort] Brands: ${brands.length}, Titles: ${titleStrings.length}`);

  // Create cohort run record
  const runId = createCohortRun({
    cohort_name,
    job_titles: JSON.stringify(titleStrings),
    status: "processing",
  });

  const errors: string[] = [];
  let totalContacts = 0;
  let listId = "";

  try {
    // Step 1: Create Apollo List
    console.log(`[Build Cohort] Creating Apollo List...`);
    const listResponse = await retryWithBackoff(() =>
      apolloClient.createList(cohort_name)
    );
    listId = listResponse.label.id;
    console.log(`[Build Cohort] Created list: ${listId}`);

    // Update run with list ID
    updateCohortRun(runId, { list_id: listId });

    // Step 2: Process each brand
    for (let i = 0; i < brands.length; i++) {
      const brand = brands[i];
      console.log(`[Build Cohort] Processing brand ${i + 1}/${brands.length}: ${brand.name} (${brand.domain})`);

      try {
        const brandContactCount = await processBrand({
          brand,
          listId,
          titleStrings,
          selectedTitles: selectedTitles.map(t => ({ title: t.title, persona: t.persona })),
          cohortName: cohort_name,
          runId,
        });

        totalContacts += brandContactCount;
        console.log(`[Build Cohort] Brand ${brand.name}: ${brandContactCount} contacts added`);
      } catch (error: unknown) {
        const errorMsg = `Brand ${brand.name}: ${getErrorMessage(error)}`;
        errors.push(errorMsg);
        console.error(`[Build Cohort] Error processing brand:`, error);

        // Log brand with 0 contacts
        createBrandLog({
          brand_name: brand.name,
          domain: brand.domain,
          cohort_name,
          cohort_list_id: listId,
          contacts_found: 0,
          cohort_run_id: runId,
        });
      }

      // Rate limiting delay between brands
      if (i < brands.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Step 3: Update cohort run with final status
    const finalStatus = "completed";

    updateCohortRun(runId, {
      status: finalStatus,
      total_contacts: totalContacts,
      completed_at: new Date().toISOString(),
      error_message: errors.length > 0 ? errors.join("; ") : undefined,
    });

    console.log(`[Build Cohort] Completed: ${totalContacts} total contacts, ${errors.length} errors`);

    return {
      run_id: runId,
      cohort_name,
      list_id: listId,
      total_contacts: totalContacts,
      brands_processed: brands.length,
      status: finalStatus,
      errors,
    };
  } catch (error: unknown) {
    console.error(`[Build Cohort] Fatal error:`, error);

    updateCohortRun(runId, {
      status: "failed",
      completed_at: new Date().toISOString(),
      error_message: getErrorMessage(error),
    });

    throw error;
  }
}

interface ProcessBrandParams {
  brand: { name: string; domain: string };
  listId: string;
  titleStrings: string[];
  selectedTitles: Array<{ title: string; persona: string }>;
  cohortName: string;
  runId: number;
}

// Helper function to find matching personas based on person's title
function findMatchingPersonas(
  personTitle: string,
  selectedTitles: Array<{ title: string; persona: string }>,
  allSelectedPersonas: string[]
): string[] {
  const lowerTitle = personTitle.toLowerCase();
  const matchedPersonas = new Set<string>();

  // Check if any selected title is contained in person's title
  for (const { title, persona } of selectedTitles) {
    if (lowerTitle.includes(title.toLowerCase())) {
      matchedPersonas.add(persona);
    }
  }

  // Fallback: if no match, use all selected personas
  if (matchedPersonas.size === 0) {
    return allSelectedPersonas;
  }

  return [...matchedPersonas];
}

async function processBrand(params: ProcessBrandParams): Promise<number> {
  const { brand, listId, titleStrings, selectedTitles, cohortName, runId } = params;

  // Get unique personas from selected titles for fallback
  const allSelectedPersonas = [...new Set(selectedTitles.map(t => t.persona))];

  console.log(`[Process Brand] Searching Apollo database for ${brand.name} (${brand.domain})`);

  // Step 1: Search Apollo's database for people (with pagination)
  let allPeople: ApolloPerson[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= 10) { // Max 10 pages = 1000 people per brand
    const searchResponse = await retryWithBackoff(() =>
      apolloClient.searchPeople({
        q_organization_domains_list: [brand.domain],
        person_titles: titleStrings,
        include_similar_titles: true,
        contact_email_status: ["verified", "likely_to_engage"],
        per_page: 100,
        page: page,
      })
    );

    console.log(`[Process Brand] Page ${page}: Found ${searchResponse.people?.length || 0} people`);

    if (searchResponse.people && searchResponse.people.length > 0) {
      allPeople.push(...searchResponse.people);
    }

    // Check if there are more pages
    hasMore = searchResponse.pagination &&
              searchResponse.pagination.page < searchResponse.pagination.total_pages;
    page++;

    // Rate limiting delay between pages
    if (hasMore) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  console.log(`[Process Brand] Total people found: ${allPeople.length}`);

  if (allPeople.length === 0) {
    // Try alternative search by organization ID
    console.log(`[Process Brand] No people found, trying org ID search...`);
    const orgResponse = await retryWithBackoff(() =>
      apolloClient.searchOrganization(brand.domain)
    );

    if (orgResponse.organizations && orgResponse.organizations.length > 0) {
      const orgId = orgResponse.organizations[0].id;
      console.log(`[Process Brand] Found org ID: ${orgId}, searching people...`);

      const altSearch = await retryWithBackoff(() =>
        apolloClient.searchPeople({
          organization_ids: [orgId],
          person_titles: titleStrings,
          include_similar_titles: true,
          contact_email_status: ["verified", "likely_to_engage"],
          per_page: 100,
        })
      );

      if (altSearch.people) {
        allPeople.push(...altSearch.people);
        console.log(`[Process Brand] Alt search found ${altSearch.people.length} people`);
      }
    }
  }

  if (allPeople.length === 0) {
    console.log(`[Process Brand] No people found for ${brand.name}`);
    createBrandLog({
      brand_name: brand.name,
      domain: brand.domain,
      cohort_name: cohortName,
      cohort_list_id: listId,
      contacts_found: 0,
      cohort_run_id: runId,
    });
    return 0;
  }

  // Step 2: Bulk enrich people to get emails and phone numbers
  console.log(`[Process Brand] Bulk enriching ${allPeople.length} people...`);
  const enrichedIdentifiers = await enrichPeopleInBatches(allPeople);
  console.log(`[Process Brand] Successfully enriched ${enrichedIdentifiers.size} people with contact info`);

  // Filter to only people who were successfully enriched (have email/phone)
  const enrichedPeople = allPeople.filter((person) =>
    enrichedIdentifiers.has(createPersonIdentifier(person))
  );

  if (enrichedPeople.length === 0) {
    console.log(`[Process Brand] No enriched contacts for ${brand.name} (0 had email/phone)`);
    createBrandLog({
      brand_name: brand.name,
      domain: brand.domain,
      cohort_name: cohortName,
      cohort_list_id: listId,
      contacts_found: 0,
      cohort_run_id: runId,
    });
    return 0;
  }

  console.log(`[Process Brand] Creating contacts for ${enrichedPeople.length} enriched people (filtered from ${allPeople.length})`);

  // Step 3: Create contacts from enriched people only (without labels - we'll bulk update later)
  const contactIds: string[] = [];
  const personToContactMap: Map<string, { contactId: string; title: string }> = new Map();

  for (const person of enrichedPeople) {
    try {
      // Create contact without labels first
      const response = await retryWithBackoff(() =>
        apolloClient.createContactFromPerson(person.id)
      );

      contactIds.push(response.contact.id);
      personToContactMap.set(person.id, {
        contactId: response.contact.id,
        title: person.title || "",
      });

      console.log(`[Process Brand] Created contact: ${response.contact.id} (${person.first_name} ${person.last_name})`);

      await new Promise((resolve) => setTimeout(resolve, INTER_BATCH_DELAY_MS)); // Rate limiting
    } catch (error) {
      console.error(`[Process Brand] Failed to create contact from person ${person.id}:`, error);
    }
  }

  if (contactIds.length === 0) {
    console.log(`[Process Brand] No contacts created for ${brand.name}`);
    createBrandLog({
      brand_name: brand.name,
      domain: brand.domain,
      cohort_name: cohortName,
      cohort_list_id: listId,
      contacts_found: 0,
      cohort_run_id: runId,
    });
    return 0;
  }

  // Step 4: Group contacts by persona for bulk updates
  // Create label for cohort name (the listId is already the cohort label)
  // Create labels for each persona that needs to be assigned
  const personaContactsMap: Map<string, string[]> = new Map();

  for (const [personId, { contactId, title }] of personToContactMap) {
    const matchedPersonas = findMatchingPersonas(title, selectedTitles, allSelectedPersonas);

    for (const persona of matchedPersonas) {
      if (!personaContactsMap.has(persona)) {
        personaContactsMap.set(persona, []);
      }
      personaContactsMap.get(persona)!.push(contactId);
    }
  }

  // Step 5: Bulk update all contacts with cohort list
  console.log(`[Process Brand] Bulk updating ${contactIds.length} contacts with cohort list...`);
  await updateContactsInBatches(contactIds, [listId]);

  // Step 6: Bulk update contacts with persona tags
  // Try to create labels for each persona - skip if already exists
  for (const [persona, personaContactIds] of personaContactsMap) {
    try {
      // Create persona label
      const labelResponse = await retryWithBackoff(() =>
        apolloClient.createList(persona)
      );
      const personaLabelId = labelResponse.label.id;

      console.log(`[Process Brand] Bulk updating ${personaContactIds.length} contacts with persona "${persona}"...`);
      await updateContactsInBatches(personaContactIds, [personaLabelId]);
    } catch (error: unknown) {
      // Check if this is a conflict error (label already exists)
      if (isConflictError(error)) {
        console.log(`[Process Brand] Skipping persona "${persona}" - label already exists`);
      } else {
        // Unexpected error - log warning but continue processing
        console.warn(`[Process Brand] Failed to create/apply persona label "${persona}": ${getErrorMessage(error)}`);
      }
    }
  }

  // Step 7: Log results
  createBrandLog({
    brand_name: brand.name,
    domain: brand.domain,
    cohort_name: cohortName,
    cohort_list_id: listId,
    contacts_found: contactIds.length,
    cohort_run_id: runId,
  });

  return contactIds.length;
}
