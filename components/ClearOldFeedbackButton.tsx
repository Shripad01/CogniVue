"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

const ClearOldFeedbackButton = () => {
  const [isClearing, setIsClearing] = useState(false);

  const handleClearOldFeedback = async () => {
    try {
      setIsClearing(true);

      const response = await fetch("/api/clear-old-feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();

      if (result.success) {
        toast.success("Old feedback cleared", {
          description: `Removed ${result.deletedCount} low-quality feedback records`,
          duration: 4000,
        });
        // Refresh the page to show updated data
        window.location.reload();
      } else {
        toast.error("Failed to clear old feedback", {
          description: result.error || "Please try again",
          duration: 4000,
        });
      }
    } catch (error) {
      console.error("Error clearing old feedback:", error);
      toast.error("Error clearing old feedback", {
        description: "Please try again later",
        duration: 4000,
      });
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Button
      onClick={handleClearOldFeedback}
      disabled={isClearing}
      variant="outline"
      size="sm"
      className="gap-2"
    >
      <Trash2 className="w-4 h-4" />
      {isClearing ? "Clearing..." : "Clear Old Feedback"}
    </Button>
  );
};

export default ClearOldFeedbackButton;
