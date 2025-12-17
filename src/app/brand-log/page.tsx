"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";

interface BrandLog {
  id: number;
  brand_name: string;
  domain: string;
  cohort_name: string;
  cohort_list_id: string | null;
  contacts_found: number;
  run_at: string;
}

const PAGE_SIZE = 50;

export default function BrandLogPage() {
  const [brands, setBrands] = useState<BrandLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchBrands(0);
  }, []);

  async function fetchBrands(pageNum: number) {
    setLoading(true);
    setError(null);
    try {
      const offset = pageNum * PAGE_SIZE;
      const response = await fetch(`/api/brands?limit=${PAGE_SIZE}&offset=${offset}`);
      if (!response.ok) {
        throw new Error("Failed to fetch brand logs");
      }
      const data = await response.json();
      setBrands(data.brands || []);
      setHasMore((data.brands?.length || 0) === PAGE_SIZE);
      setPage(pageNum);
    } catch (err: unknown) {
      console.error("Failed to fetch brand logs:", err);
      setError("Failed to load brand logs. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handlePrevPage() {
    if (page > 0) {
      fetchBrands(page - 1);
    }
  }

  function handleNextPage() {
    if (hasMore) {
      fetchBrands(page + 1);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleString();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-3xl font-bold">Brand Log</h2>
          <p className="text-muted-foreground mt-2">
            Track which brands have been processed in which cohorts.
          </p>
        </div>
        <Button onClick={() => fetchBrands(page)} variant="outline" size="sm" aria-label="Refresh brand logs">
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
        <div className="text-center py-8 text-muted-foreground">Loading brand logs...</div>
      ) : brands.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No brands processed yet. Build your first cohort to get started!
        </div>
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brand Name</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Cohort Name</TableHead>
                <TableHead>List ID</TableHead>
                <TableHead>Contacts Found</TableHead>
                <TableHead>Processed At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brands.map((brand) => (
                <TableRow key={brand.id}>
                  <TableCell className="font-medium">{brand.brand_name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{brand.domain}</TableCell>
                  <TableCell>{brand.cohort_name}</TableCell>
                  <TableCell>
                    {brand.cohort_list_id ? (
                      <a
                        href={`https://app.apollo.io/#/labels/${brand.cohort_list_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {brand.cohort_list_id.substring(0, 8)}...
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <span className={brand.contacts_found === 0 ? "text-muted-foreground" : "font-medium"}>
                      {brand.contacts_found}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm">{formatDate(brand.run_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {!loading && brands.length > 0 && (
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
