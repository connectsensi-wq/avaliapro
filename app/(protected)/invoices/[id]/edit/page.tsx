"use client";

import React from "react";
import { useParams } from "next/navigation";
import InvoiceEditorPage from "@/components/invoices/invoiceeditorpage";

export default function EditInvoicePage() {
  const params = useParams<{ id: string }>();
  return <InvoiceEditorPage invoiceId={params?.id} />;
}
