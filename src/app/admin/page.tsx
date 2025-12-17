"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, RefreshCw, Edit, Trash2 } from "lucide-react";

interface JobTitle {
  id: number;
  title: string;
  persona: string;
  is_default: boolean;
  created_at: string;
}

export default function AdminPage() {
  const [titles, setTitles] = useState<JobTitle[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingTitle, setEditingTitle] = useState<JobTitle | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formPersona, setFormPersona] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchTitles();
  }, []);

  async function fetchTitles() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/job-titles");
      if (!response.ok) {
        throw new Error("Failed to fetch job titles");
      }
      const data = await response.json();
      setTitles(data.titles || []);
    } catch (err: unknown) {
      console.error("Failed to fetch job titles:", err);
      setError("Failed to load job titles. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleAdd() {
    setEditingTitle(null);
    setFormTitle("");
    setFormPersona("");
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  function handleEdit(title: JobTitle) {
    setEditingTitle(title);
    setFormTitle(title.title);
    setFormPersona(title.persona);
    setShowForm(true);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!formTitle.trim() || !formPersona) {
      setError("Title and persona are required");
      return;
    }

    setSubmitting(true);
    try {
      if (editingTitle) {
        // Update
        const response = await fetch("/api/job-titles", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingTitle.id,
            title: formTitle,
            persona: formPersona,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to update job title");
        }

        setSuccess("Job title updated successfully");
      } else {
        // Create
        const response = await fetch("/api/job-titles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle,
            persona: formPersona,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Failed to create job title");
        }

        setSuccess("Job title created successfully");
      }

      setShowForm(false);
      fetchTitles();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Are you sure you want to delete this job title?")) {
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/job-titles?id=${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete job title");
      }

      setSuccess("Job title deleted successfully");
      fetchTitles();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-3xl font-bold">Admin</h2>
          <p className="text-muted-foreground mt-2">
            Manage preset job titles and persona mappings.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={fetchTitles} variant="outline" size="sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button onClick={handleAdd} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            Add Job Title
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" aria-live="polite" className="rounded-md bg-destructive/10 p-4 text-sm text-destructive mb-4">
          {error}
        </div>
      )}
      {success && (
        <div role="status" aria-live="polite" className="rounded-md bg-green-50 p-4 text-sm text-green-800 border border-green-200 mb-4">
          {success}
        </div>
      )}

      {showForm && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>{editingTitle ? "Edit Job Title" : "Add New Job Title"}</CardTitle>
            <CardDescription>
              {editingTitle ? "Update the job title details" : "Create a new custom job title"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Job Title</Label>
                  <Input
                    id="title"
                    type="text"
                    placeholder="e.g., Director of Growth"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    maxLength={200}
                    disabled={submitting}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="persona">Persona</Label>
                  <Select value={formPersona} onValueChange={setFormPersona} disabled={submitting} required>
                    <SelectTrigger id="persona">
                      <SelectValue placeholder="Select a persona" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CEO">CEO</SelectItem>
                      <SelectItem value="CMO">CMO</SelectItem>
                      <SelectItem value="Marketing Ops">Marketing Ops</SelectItem>
                      <SelectItem value="Franchise Ops">Franchise Ops</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : editingTitle ? "Update" : "Create"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={submitting}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading job titles...</div>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Persona</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {titles.map((title) => (
                <TableRow key={title.id}>
                  <TableCell className="font-medium">{title.title}</TableCell>
                  <TableCell>{title.persona}</TableCell>
                  <TableCell>
                    {title.is_default ? (
                      <Badge variant="secondary">Default</Badge>
                    ) : (
                      <Badge variant="outline">Custom</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(title.created_at)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(title)}
                        disabled={title.is_default || submitting}
                        aria-label={`Edit ${title.title}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(title.id)}
                        disabled={title.is_default || submitting}
                        aria-label={`Delete ${title.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="mt-6 p-4 bg-muted rounded-lg">
        <p className="text-sm text-muted-foreground">
          <strong>Note:</strong> Default job titles cannot be edited or deleted. You can only manage custom job titles
          that you've added.
        </p>
      </div>
    </div>
  );
}
