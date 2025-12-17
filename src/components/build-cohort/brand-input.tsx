"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

export interface Brand {
  id: string;
  name: string;
  domain: string;
}

interface BrandInputProps {
  brand: Brand;
  onChange: (brand: Brand) => void;
  onRemove: () => void;
  showRemove: boolean;
}

export function BrandInput({ brand, onChange, onRemove, showRemove }: BrandInputProps) {
  return (
    <div className="flex gap-4 items-end">
      <div className="flex-1">
        <Label htmlFor={`brand-name-${brand.id}`}>Brand Name</Label>
        <Input
          id={`brand-name-${brand.id}`}
          type="text"
          placeholder="e.g., Subway"
          value={brand.name}
          onChange={(e) => onChange({ ...brand, name: e.target.value })}
          maxLength={200}
          required
        />
      </div>
      <div className="flex-1">
        <Label htmlFor={`brand-domain-${brand.id}`}>Domain</Label>
        <Input
          id={`brand-domain-${brand.id}`}
          type="text"
          placeholder="e.g., subway.com"
          value={brand.domain}
          onChange={(e) => onChange({ ...brand, domain: e.target.value })}
          maxLength={253}
          required
        />
      </div>
      {showRemove && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="shrink-0"
          aria-label={`Remove brand ${brand.name || "entry"}`}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
