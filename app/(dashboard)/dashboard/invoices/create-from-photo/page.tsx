/**
 * OCR Feature Removed Page
 * Feature has been deprecated - redirects users to manual invoice creation
 */

"use client";

import Link from "next/link";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";

export default function OcrRemovedPage() {
  const newInvoice = useNewInvoiceDrawer();
  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-2xl px-4">
        {/* Breadcrumb */}
        <div className="mb-4 flex items-center space-x-2 text-sm text-slate-600">
          <Link href="/dashboard/invoices" className="inline-flex min-h-11 items-center text-emerald-800 hover:underline">
            Invoices
          </Link>
          <span>›</span>
          <span className="text-slate-900">Create Invoice</span>
        </div>

        {/* Feature Removed Card */}
        <div className="rounded-lg border border-slate-200 bg-white p-8 shadow-sm text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
            <Camera className="h-8 w-8 text-slate-400" />
          </div>
          
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Photo invoices are unavailable
          </h1>
          
          <p className="text-slate-600 mb-6 max-w-md mx-auto">
            Enter the details yourself or send them to SuoOps on WhatsApp.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => newInvoice.open()} className="w-full sm:w-auto">
                Create Invoice Manually
              </Button>
            <Link href="/dashboard/invoices" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
                View All Invoices
            </Link>
          </div>

          <div className="mt-8 rounded-lg bg-blue-50 border border-blue-200 p-4">
            <p className="text-sm text-blue-800">
              <strong>💡 Tip:</strong> Send a WhatsApp message like &quot;Invoice John 5000 for web design&quot; 
              to quickly create invoices on the go!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
