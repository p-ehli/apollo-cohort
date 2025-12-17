"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw, ChevronLeft, ChevronRight, CheckCircle, XCircle, Loader2, Clock } from "lucide-react";

interface CohortRun {
  id: number;
  cohort_name: string;
  list_id: string | null;
  total_contacts: number;
  status: "pending" | "processing" | "completed" | "failed";
  job_titles: string;
  run_at: string;
  completed_at: string | null;
  error_message: string | null;
}

const PAGE_SIZE = 50;

export default function RunHistoryPage() {
  const [runs, setRuns] = useState<CohortRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchRuns(0);
  }, []);

  async function fetchRuns(pageNum: number) {
    setLoading(true);
    setError(null);
    try {
      const offset = pageNum * PAGE_SIZE;
      const response = await fetch(`/api/runs?limit=${PAGE_SIZE}&offset=${offset}`);
      if (!response.ok) {
        throw new Error("Failed to fetch runs");
      }
      const data = await response.json();
      setRuns(data.runs || []);
      setHasMore((data.runs?.length || 0) === PAGE_SIZE);
      setPage(pageNum);
    } catch (err: unknown) {
      console.error("Failed to fetch runs:", err);
      setError("Failed to load run history. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handlePrevPage() {
    if (page > 0) {
      fetchRuns(page - 1);
    }
  }

  function handleNextPage() {
    if (hasMore) {
      fetchRuns(page + 1);
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "completed":
        return (
          <Badge variant="success" className="inline-flex items-center gap-1">
            <CheckCircle className="h-3 w-3" aria-hidden="true" />
            Completed
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="destructive" className="inline-flex items-center gap-1">
            <XCircle className="h-3 w-3" aria-hidden="true" />
            Failed
          </Badge>
        );
      case "processing":
        return (
          <Badge variant="warning" className="inline-flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            Processing
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {status}
          </Badge>
        );
    }
  }

  function formatDate(dateString: string | null) {
    if (!dateString) return "—";
    return new Date(dateString).toLocaleString();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-3xl font-bold">Run History</h2>
          <p className="text-muted-foreground mt-2">
            View all cohort runs and their results.
          </p>
        </div>
        <Button onClick={() => fetchRuns(page)} variant="outline" size="sm" aria-label="Refresh run history">
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div role="alert" aria-live="polite" className="rounded-md bg-destructive/10 p-4 text-sm text-destructive mb-4">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">Loading runs...</div>
      ) : runs.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No cohort runs yet. Build your first cohort to get started!
        </div>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cohort Name</TableHead>
                <TableHead>List ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Contacts</TableHead>
                <TableHead>Run At</TableHead>
                <TableHead>Completed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow key={run.id}>
                  <TableCell className="font-medium">{run.cohort_name}</TableCell>
                  <TableCell>
                    {run.list_id ? (
                      <a
                        href={`https://app.apollo.io/#/labels/${run.list_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {run.list_id.substring(0, 8)}...
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(run.status)}</TableCell>
                  <TableCell>{run.total_contacts}</TableCell>
                  <TableCell className="text-sm">{formatDate(run.run_at)}</TableCell>
                  <TableCell className="text-sm">{formatDate(run.completed_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {!loading && runs.length > 0 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-muted-foreground">
            Page {page + 1} {hasMore ? "" : "(last page)"}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrevPage}
              disabled={page === 0}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={!hasMore}
              aria-label="Next page"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
