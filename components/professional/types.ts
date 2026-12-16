export interface MonthlyPoint {
  month: number;
  label: string;
  production: number;
}

export interface RecentInvoiceItem {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  issueDate: string;
  clientName: string;
  companyName: string;
  productionValue: number;
  netPayableAmount: number;
  netReceivedAmount: number;
  adminFeePercentage: number;
  adminFeeAmount: number;
  payoutStatus: "pending" | "partially_paid" | "paid";
  lastPaymentDate: string | null;
}

export interface DashboardPayload {
  linked: boolean;
  onboardingRequired?: boolean;
  professionalName: string;
  specialtyName: string | null;
  selectedYear: number;
  availableYears: number[];
  annualProduction: number;
  annualNetReceived: number;
  monthlyProduction: MonthlyPoint[];
  recentInvoices: RecentInvoiceItem[];
  unreadNotificationsCount: number;
}

export interface NotificationItem {
  id: string;
  type: "INVOICE_EMITTED" | "PAYABLE_PAID" | string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}
