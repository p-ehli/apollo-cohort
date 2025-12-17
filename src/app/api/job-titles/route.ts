import { NextResponse } from "next/server";
import { getJobTitles, getJobTitlesByPersona, createJobTitle, updateJobTitle, deleteJobTitle } from "@/lib/db";

const VALID_PERSONAS = ["CEO", "CMO", "Marketing Ops", "Franchise Ops"] as const;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupBy = searchParams.get("groupBy");

    if (groupBy === "persona") {
      const titles = getJobTitlesByPersona();
      return NextResponse.json({ titles });
    } else {
      const titles = getJobTitles();
      return NextResponse.json({ titles });
    }
  } catch (error: unknown) {
    console.error("[API] Error fetching job titles:", error);
    return NextResponse.json(
      { error: "Failed to fetch job titles" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, persona } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { error: "title is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!persona || !VALID_PERSONAS.includes(persona)) {
      return NextResponse.json(
        { error: `Invalid persona. Must be one of: ${VALID_PERSONAS.join(", ")}` },
        { status: 400 }
      );
    }

    const id = createJobTitle(title.trim(), persona, false);
    return NextResponse.json({ success: true, id });
  } catch (error: unknown) {
    console.error("[API] Error creating job title:", error);
    return NextResponse.json(
      { error: "Failed to create job title" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, title, persona } = body;

    if (typeof id !== "number" || id < 1) {
      return NextResponse.json(
        { error: "id must be a positive number" },
        { status: 400 }
      );
    }

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { error: "title is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    if (!persona || !VALID_PERSONAS.includes(persona)) {
      return NextResponse.json(
        { error: `Invalid persona. Must be one of: ${VALID_PERSONAS.join(", ")}` },
        { status: 400 }
      );
    }

    updateJobTitle(id, title.trim(), persona);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("[API] Error updating job title:", error);
    return NextResponse.json(
      { error: "Failed to update job title" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get("id") || "");

    if (isNaN(id) || id < 1) {
      return NextResponse.json(
        { error: "Valid positive id is required" },
        { status: 400 }
      );
    }

    deleteJobTitle(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("[API] Error deleting job title:", error);
    return NextResponse.json(
      { error: "Failed to delete job title" },
      { status: 500 }
    );
  }
}
