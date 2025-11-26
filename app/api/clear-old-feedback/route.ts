import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/actions/auth.action";
import { clearOldFeedback } from "@/lib/actions/general.action";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not authenticated" },
        { status: 401 }
      );
    }

    const result = await clearOldFeedback(user.id);

    if (result.success) {
      return NextResponse.json({
        success: true,
        message: `Cleared ${result.deletedCount} old feedback records`,
        deletedCount: result.deletedCount,
      });
    } else {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("Error in clear-old-feedback API:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
