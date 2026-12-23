"use client";

import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WishlistButtonProps {
  onClick: (e: React.MouseEvent) => void;
  label?: string;
}

export const WishlistButton = ({ onClick, label }: WishlistButtonProps) => {
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={label || 'Add to wishlist'}
    >
      <Heart className="h-6 w-6 text-white" />
    </Button>
  );
};
