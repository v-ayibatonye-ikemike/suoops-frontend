"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Pencil, Check, X, Loader2, Mail, User } from "lucide-react";
import { updateProfile } from "@/api/user";

interface ProfileSectionProps {
  currentName?: string;
  email?: string | null;
}

export function ProfileSection({ currentName, email }: ProfileSectionProps) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [name, setName] = useState(currentName || "");

  const updateMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: () => {
      toast.success("Name updated successfully!");
      setIsEditing(false);
      // Invalidate user query to refresh all user data
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onError: (error: Error & { response?: { data?: { detail?: string } } }) => {
      const message = error.response?.data?.detail || error.message || "Failed to update name";
      toast.error(message);
    },
  });

  const handleSave = () => {
    const trimmedName = name.trim();
    
    if (!trimmedName) {
      toast.error("Name cannot be empty");
      return;
    }

    if (trimmedName.length > 120) {
      toast.error("Name must be 120 characters or fewer");
      return;
    }

    updateMutation.mutate({ name: trimmedName });
  };

  const handleCancel = () => {
    setName(currentName || "");
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      handleCancel();
    }
  };

  return (
    <>
    <div className="py-5">
      <p id="name-label" className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <User aria-hidden className="h-4 w-4" /> Full Name
      </p>
      
      {isEditing ? (
        <div className="flex items-center gap-2">
          <input
            id="profile-full-name"
            aria-labelledby="name-label"
            autoComplete="name"
            maxLength={120}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter your name"
            disabled={updateMutation.isPending}
            className="min-w-0 flex-1 rounded-lg border border-brand-border/60 bg-brand-card px-3 py-2 text-sm text-brand-text placeholder:text-brand-textMuted focus:border-brand-accent focus:outline-none focus:ring-1 focus:ring-brand-accent disabled:opacity-50"
            autoFocus
          />
          
          <button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            className="grid h-11 w-11 place-items-center rounded-lg bg-brand-evergreen text-white disabled:opacity-50"
            aria-label="Save name"
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
          </button>
          
          <button
            onClick={handleCancel}
            disabled={updateMutation.isPending}
            className="grid h-11 w-11 place-items-center rounded-lg border border-brand-border text-brand-textMuted hover:bg-slate-50 disabled:opacity-50"
            aria-label="Cancel editing"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 break-words text-sm">
            {currentName || "No name set"}
          </div>
          
          <button
            onClick={() => { setName(currentName || ""); setIsEditing(true); }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-brand-jadeText hover:bg-slate-50"
            aria-label="Edit name"
            title="Edit name"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
          )}
      
      <p className="mt-2 text-xs text-brand-textMuted">
        Your name appears on invoices and team communications
      </p>
    </div>
    {email && <div className="py-5 text-sm">
      <p className="mb-2 flex items-center gap-2 font-semibold"><Mail aria-hidden className="h-4 w-4" /> Email</p>
      <p className="break-words">{reveal ? email : email.replace(/^(.).*@/, "$1•••@")}</p>
      <button type="button" className="min-h-11 font-medium text-brand-jadeText underline" onClick={() => setReveal(!reveal)}>{reveal ? "Hide email" : "Show email"}</button>
    </div>}
    </>
  );
}
