"use client";

import { useState, useEffect } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface JobTitle {
  id: number;
  title: string;
  persona: string;
}

interface JobTitleSelectorProps {
  selectedTitles: number[];
  onChange: (titles: number[]) => void;
}

export function JobTitleSelector({ selectedTitles, onChange }: JobTitleSelectorProps) {
  const [titlesByPersona, setTitlesByPersona] = useState<Record<string, JobTitle[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchJobTitles();
  }, []);

  async function fetchJobTitles() {
    setError(null);
    try {
      const response = await fetch("/api/job-titles?groupBy=persona");
      if (!response.ok) {
        throw new Error("Failed to fetch job titles");
      }
      const data = await response.json();
      setTitlesByPersona(data.titles || {});
    } catch (err: unknown) {
      console.error("Failed to fetch job titles:", err);
      setError("Failed to load job titles. Please refresh the page.");
    } finally {
      setLoading(false);
    }
  }

  const handleToggle = (titleId: number) => {
    const newSelected = selectedTitles.includes(titleId)
      ? selectedTitles.filter((id) => id !== titleId)
      : [...selectedTitles, titleId];
    onChange(newSelected);
  };

  const handleSelectAllPersona = (persona: string) => {
    const personaTitles = titlesByPersona[persona] || [];
    const personaTitleIds = personaTitles.map((t) => t.id);
    const allSelected = personaTitleIds.every((id) => selectedTitles.includes(id));

    if (allSelected) {
      // Deselect all
      onChange(selectedTitles.filter((id) => !personaTitleIds.includes(id)));
    } else {
      // Select all
      const newSelected = [...new Set([...selectedTitles, ...personaTitleIds])];
      onChange(newSelected);
    }
  };

  if (loading) {
    return <div className="text-sm text-muted-foreground">Loading job titles...</div>;
  }

  if (error) {
    return (
      <div role="alert" className="text-sm text-destructive p-4 bg-destructive/10 rounded-md">
        {error}
      </div>
    );
  }

  const personas = Object.keys(titlesByPersona).sort();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-base">Select Job Titles</Label>
        <span className="text-sm text-muted-foreground">
          {selectedTitles.length} selected
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {personas.map((persona) => {
          const titles = titlesByPersona[persona] || [];
          const allSelected = titles.every((t) => selectedTitles.includes(t.id));
          const someSelected = titles.some((t) => selectedTitles.includes(t.id));

          return (
            <Card key={persona}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">{persona}</CardTitle>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSelectAllPersona(persona)}
                    aria-label={allSelected ? `Deselect all ${persona} titles` : `Select all ${persona} titles`}
                  >
                    {allSelected ? "Deselect All" : "Select All"}
                  </Button>
                </div>
                <CardDescription className="text-xs">
                  {titles.filter((t) => selectedTitles.includes(t.id)).length} of {titles.length} selected
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {titles.map((title) => (
                  <div key={title.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`title-${title.id}`}
                      checked={selectedTitles.includes(title.id)}
                      onCheckedChange={() => handleToggle(title.id)}
                    />
                    <label
                      htmlFor={`title-${title.id}`}
                      className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {title.title}
                    </label>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
