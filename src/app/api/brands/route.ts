import { NextResponse } from "next/server";
import { getBrandLogs } from "@/lib/db";

// Validation helpers
function parsePositiveInt(value: string | null, defaultValue: number, max: number): number {
  const parsed = parseInt(value || String(defaultValue));
  if (isNaN(parsed) || parsed < 1) return defaultValue;
  return Math.min(parsed, max);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parsePositiveInt(searchParams.get("limit"), 50, 100);
    const offset = parsePositiveInt(searchParams.get("offset"), 0, 10000);

    const brands = getBrandLogs(limit, offset);

    return NextResponse.json({ brands });
  } catch (error: unknown) {
    console.error("[API] Error fetching brand logs:", error);
    return NextResponse.json(
      { error: "Failed to fetch brand logs" },
      { status: 500 }
    );
  }
}
