import { NextResponse } from "next/server";
import { getCohortRun } from "@/lib/db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const runId = parseInt(id);

    if (isNaN(runId) || runId < 1) {
      return NextResponse.json({ error: "Invalid run ID" }, { status: 400 });
    }

    const run = getCohortRun(runId);

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    return NextResponse.json({ run });
  } catch (error: unknown) {
    console.error("[API] Error fetching cohort run:", error);
    return NextResponse.json(
      { error: "Failed to fetch cohort run" },
      { status: 500 }
    );
  }
}
