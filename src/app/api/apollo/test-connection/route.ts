import { NextResponse } from "next/server";
import { apolloClient } from "@/lib/apollo/client";

export async function GET() {
  try {
    const isConnected = await apolloClient.testConnection();

    if (isConnected) {
      return NextResponse.json({
        success: true,
        message: "Apollo API connection successful",
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          message: "Apollo API connection failed",
        },
        { status: 500 }
      );
    }
  } catch (error: unknown) {
    console.error("[API] Error testing Apollo connection:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Apollo API connection failed",
      },
      { status: 500 }
    );
  }
}
