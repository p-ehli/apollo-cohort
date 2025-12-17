"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BrandInput, type Brand } from "./brand-input";
import { JobTitleSelector } from "./job-title-selector";
import { Plus, Loader2 } from "lucide-react";

export function CohortForm() {
  const [cohortName, setCohortName] = useState("");
  const [brands, setBrands] = useState<Brand[]>([
    { id: crypto.randomUUID(), name: "", domain: "" },
  ]);
  const [selectedTitles, setSelectedTitles] = useState<number[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const addBrand = () => {
    setBrands([...brands, { id: crypto.randomUUID(), name: "", domain: "" }]);
  };

  const removeBrand = (id: string) => {
    setBrands(brands.filter((b) => b.id !== id));
  };

  const updateBrand = (id: string, updatedBrand: Brand) => {
    setBrands(brands.map((b) => (b.id === id ? updatedBrand : b)));
  };

  const validateForm = (): string | null => {
    if (!cohortName.trim()) {
      return "Cohort name is required";
    }
    if (cohortName.length > 100) {
      return "Cohort name must be 100 characters or less";
    }
    if (brands.length === 0) {
      return "At least one brand is required";
    }
    for (const brand of brands) {
      if (!brand.name.trim()) {
        return "All brands must have a name";
      }
      if (!brand.domain.trim()) {
        return "All brands must have a domain";
      }
      // Basic domain validation
      const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z]{2,}$/;
      if (!domainRegex.test(brand.domain)) {
        return `Invalid domain format: ${brand.domain}`;
      }
    }
    if (selectedTitles.length === 0) {
      return "At least one job title must be selected";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/cohort/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cohort_name: cohortName,
          brands: brands.map((b) => ({ name: b.name, domain: b.domain })),
          job_title_ids: selectedTitles,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to build cohort");
      }

      setSuccess(
        `Cohort "${cohortName}" is being built! Run ID: ${data.run_id}. Check Run History for progress.`
      );

      // Reset form
      setCohortName("");
      setBrands([{ id: crypto.randomUUID(), name: "", domain: "" }]);
      setSelectedTitles([]);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An error occurred while building the cohort";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Cohort Name */}
      <Card>
        <CardHeader>
          <CardTitle>Cohort Details</CardTitle>
          <CardDescription>Give your cohort a descriptive name</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="cohort-name">Cohort Name</Label>
            <Input
              id="cohort-name"
              type="text"
              placeholder="e.g., Q1 2025 Franchise Brands"
              value={cohortName}
              onChange={(e) => setCohortName(e.target.value)}
              maxLength={100}
              required
            />
            <p className="text-xs text-muted-foreground">
              {cohortName.length}/100 characters
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Brands */}
      <Card>
        <CardHeader>
          <CardTitle>Target Brands</CardTitle>
          <CardDescription>
            Add the brands you want to search for contacts
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {brands.map((brand, index) => (
            <BrandInput
              key={brand.id}
              brand={brand}
              onChange={(updatedBrand) => updateBrand(brand.id, updatedBrand)}
              onRemove={() => removeBrand(brand.id)}
              showRemove={brands.length > 1}
            />
          ))}
          <Button type="button" variant="outline" onClick={addBrand} className="w-full">
            <Plus className="mr-2 h-4 w-4" />
            Add Another Brand
          </Button>
        </CardContent>
      </Card>

      {/* Job Titles */}
      <Card>
        <CardHeader>
          <CardTitle>Job Titles</CardTitle>
          <CardDescription>
            Select the job titles to search for at each brand
          </CardDescription>
        </CardHeader>
        <CardContent>
          <JobTitleSelector selectedTitles={selectedTitles} onChange={setSelectedTitles} />
        </CardContent>
      </Card>

      {/* Error/Success Messages */}
      {error && (
        <div role="alert" aria-live="polite" className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}
      {success && (
        <div role="status" aria-live="polite" className="rounded-md bg-green-50 p-4 text-sm text-green-800 border border-green-200">
          {success}
        </div>
      )}

      {/* Submit Button */}
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Building Cohort...
            </>
          ) : (
            "Build Cohort"
          )}
        </Button>
      </div>
    </form>
  );
}
