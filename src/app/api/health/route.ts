import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const checks: Record<string, { status: "ok" | "error"; message?: string }> = {
    server: { status: "ok" },
    database: { status: "ok" },
  };

  // Check database connectivity
  try {
    db.prepare("SELECT 1").get();
  } catch (error: unknown) {
    checks.database = {
      status: "error",
      message: "Database connection failed",
    };
  }

  const allHealthy = Object.values(checks).every((c) => c.status === "ok");

  return NextResponse.json(
    {
      status: allHealthy ? "healthy" : "unhealthy",
      timestamp: new Date().toISOString(),
      checks,
    },
    { status: allHealthy ? 200 : 503 }
  );
}
