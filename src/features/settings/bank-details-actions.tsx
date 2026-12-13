import { Button } from "@/components/ui/button";

interface ActionsProps {
  canClear: boolean;
  hasChanges: boolean;
  isFormValid: boolean;
  isDeleting: boolean;
  isSaving: boolean;
  onClear: () => void;
}

export function BankDetailsActions({
  canClear,
  hasChanges,
  isFormValid,
  isDeleting,
  isSaving,
  onClear,
}: ActionsProps) {
  return (
    <div className="flex flex-col gap-3 border-t border-brand-border/60 pt-6 text-brand-text sm:flex-row sm:items-center sm:justify-between">
      <div className="text-xs text-brand-textMuted">
        <span className="text-red-500">*</span> Required fields
      </div>
      <div className="grid gap-2">
        <Button
          type="submit"
          disabled={!hasChanges || !isFormValid || isSaving || isDeleting}
          className="min-h-12 min-w-[160px]"
        >
          {isSaving ? "Saving" : "Save Changes"}
        </Button>
        {canClear && <button type="button" onClick={onClear} disabled={isDeleting || isSaving}
          className="min-h-11 text-sm text-red-700">{isDeleting ? "Removing…" : "Remove bank account"}</button>}
      </div>
    </div>
  );
}
