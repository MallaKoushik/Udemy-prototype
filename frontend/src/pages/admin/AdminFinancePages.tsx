import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Plus, Trash2, X } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useToast } from "@/components/ui/ToastProvider";
import { Order } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const fieldCls =
  "w-full h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] placeholder:text-[#625e77] focus:outline-none focus:border-[#562bd7]";

export const AdminOrdersPage: React.FC = () => {
  const [search, setSearch] = useState("");
  const { data } = useQuery({
    queryKey: ["admin-orders", search],
    queryFn: async () => (await api.get("/admin/orders/", { params: { search: search || undefined, page_size: 50 } })).data,
  });

  const orders: Order[] = data?.results || [];

  const downloadReceipt = async (id: number, num: string) => {
    const res = await api.get(`/learner/orders/${id}/receipt/`, { responseType: "blob" });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `receipt-${num}.pdf`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / ORDERS</p>
          <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Orders</h1>
          <p className="text-sm text-[#625e77]">All simulated marketplace orders and downloadable PDF receipts</p>
        </div>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order # or learner..." className="h-10 px-3 rounded-[9px] border border-[#e6e2ee] bg-white text-sm text-[#191631] w-full sm:w-64 focus:outline-none focus:border-[#562bd7]" />
      </div>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Order #</th>
              <th className="py-3 px-4">Learner</th>
              <th className="py-3 px-4">Items</th>
              <th className="py-3 px-4">Total</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5 text-right">Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {orders.map((o, idx) => (
              <tr key={o.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#191631]">{o.order_number}</td>
                <td className="py-3.5 px-4 text-xs">
                  <p className="font-semibold text-[#191631]">{o.billing_name}</p>
                  <p className="text-[#625e77]">{o.billing_email}</p>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#625e77]">{o.items.map((i) => i.course_title).join(", ")}</td>
                <td className="py-3.5 px-4 font-bold text-[#191631]">${o.total_amount}</td>
                <td className="py-3.5 px-4">
                  <Badge variant={o.status === "completed" ? "success" : o.status === "refunded" ? "warning" : "danger"}>
                    {o.status === "completed" ? "Paid" : o.status.toUpperCase()}
                  </Badge>
                </td>
                <td className="py-3.5 px-5 text-right">
                  <Button size="sm" variant="outline" onClick={() => downloadReceipt(o.id, o.order_number)}>
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminPaymentsPage: React.FC = () => {
  const { data } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: async () => (await api.get("/admin/payments/", { params: { page_size: 50 } })).data,
  });

  const payments = data?.results || [];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / LEDGER</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Simulated payments</h1>
        <p className="text-sm text-[#625e77]">Transaction ledger from the simulated prototype gateway</p>
      </div>
      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Transaction Ref</th>
              <th className="py-3 px-4">Order</th>
              <th className="py-3 px-4">Method</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5">Simulated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {payments.map((p: { id: number; transaction_ref: string; order_number: string; payment_method: string; amount: string; status: string; is_simulated: boolean }, idx: number) => (
              <tr key={p.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5 font-mono text-xs font-bold text-[#191631]">{p.transaction_ref}</td>
                <td className="py-3.5 px-4 text-xs font-semibold text-[#191631]">{p.order_number}</td>
                <td className="py-3.5 px-4 text-xs uppercase text-[#625e77]">{p.payment_method}</td>
                <td className="py-3.5 px-4 font-bold text-[#191631]">${p.amount}</td>
                <td className="py-3.5 px-4"><Badge variant={p.status === "success" ? "success" : p.status === "refunded" ? "warning" : "danger"}>{p.status}</Badge></td>
                <td className="py-3.5 px-5"><Badge variant="neutral">{p.is_simulated ? "Simulated" : "Live"}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminRefundsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [notes, setNotes] = useState<Record<number, string>>({});

  const { data } = useQuery({
    queryKey: ["admin-refunds"],
    queryFn: async () => (await api.get("/admin/refunds/", { params: { page_size: 50 } })).data,
  });

  const refunds = data?.results || [];

  const handleDecision = async (id: number, decision: "approve" | "reject") => {
    try {
      await api.post(`/admin/refunds/${id}/decision/`, {
        decision,
        admin_notes: notes[id] || (decision === "approve" ? "Approved per prototype refund policy." : "Declined after review."),
      });
      queryClient.invalidateQueries({ queryKey: ["admin-refunds"] });
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast({ title: `Refund ${decision}d`, type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / REFUNDS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Refund requests</h1>
        <p className="text-sm text-[#625e77]">Approve or reject simulated refund requests and automatically update enrollment access</p>
      </div>

      <div className="space-y-4">
        {refunds.length === 0 ? (
          <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-10 text-center text-sm text-[#625e77]">No refund requests.</div>
        ) : (
          refunds.map((r: { id: number; order_number: string; user_name: string; user_email: string; amount: string; reason: string; status: string; refund_ref: string; admin_notes: string }) => (
            <div key={r.id} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#191631] mr-2">{r.order_number}</span>
                  <span className="text-xs text-[#625e77]">{r.user_name} ({r.user_email})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-[#191631]">${r.amount}</span>
                  <Badge variant={r.status === "approved" ? "success" : r.status === "rejected" ? "danger" : "warning"}>
                    {r.status.toUpperCase()}
                  </Badge>
                </div>
              </div>
              <p className="text-sm text-[#191631]"><strong>Learner Reason:</strong> {r.reason}</p>
              {r.refund_ref && <p className="text-xs font-mono text-[#176348]">Simulated Refund Ref: {r.refund_ref}</p>}
              {r.status === "pending" && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <input
                    type="text"
                    value={notes[r.id] || ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                    placeholder="Admin notes (optional)..."
                    className="flex-1 h-9 px-3 rounded-[8px] border border-[#e6e2ee] text-xs min-w-[200px]"
                  />
                  <Button size="sm" onClick={() => handleDecision(r.id, "approve")}>
                    <Check className="h-3.5 w-3.5" /> Approve Refund
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => handleDecision(r.id, "reject")}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AdminCouponsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("25");
  const [maxUses, setMaxUses] = useState("100");

  const { data: coupons } = useQuery({
    queryKey: ["admin-coupons"],
    queryFn: async () => (await api.get("/admin/coupons/")).data,
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/admin/coupons/", {
        code: code.trim().toUpperCase(),
        discount_type: discountType,
        discount_value: discountValue,
        max_uses: Number(maxUses),
        is_active: true,
      });
      setCode("");
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
      toast({ title: "Coupon created", type: "success" });
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#562bd7]">FOLIO ADMIN / PROMOTIONS</p>
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[#191631] mt-1">Coupons &amp; promotional offers</h1>
        <p className="text-sm text-[#625e77]">Create discount codes that apply live in the Shopping Cart and Checkout</p>
      </div>

      <form onSubmit={handleCreate} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Coupon Code</label>
          <input type="text" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="SAVE40" className={`${fieldCls} uppercase`} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Discount Type</label>
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed")} className={fieldCls}>
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed ($)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Value</label>
          <input type="number" step="0.01" required value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className={fieldCls} />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#625e77] mb-1">Max Uses</label>
          <input type="number" required value={maxUses} onChange={(e) => setMaxUses(e.target.value)} className={fieldCls} />
        </div>
        <Button type="submit"><Plus className="h-4 w-4" /> Create Coupon</Button>
      </form>

      <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="bg-[#f1eff7] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#625e77]">
              <th className="py-3 px-5">Code</th>
              <th className="py-3 px-4">Discount</th>
              <th className="py-3 px-4">Usage</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e6e2ee]">
            {(coupons || []).map((c: { id: number; code: string; discount_type: string; discount_value: string; used_count: number; max_uses: number; is_active: boolean }, idx: number) => (
              <tr key={c.id} className={idx % 2 === 1 ? "bg-[#faf9fc]" : "bg-white"}>
                <td className="py-3.5 px-5 font-mono font-bold text-[#562bd7]">{c.code}</td>
                <td className="py-3.5 px-4 font-semibold text-[#191631]">{c.discount_type === "percentage" ? `${c.discount_value}%` : `$${c.discount_value}`}</td>
                <td className="py-3.5 px-4 text-xs text-[#625e77]">{c.used_count} / {c.max_uses}</td>
                <td className="py-3.5 px-4"><Badge variant={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Inactive"}</Badge></td>
                <td className="py-3.5 px-5 text-right space-x-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await api.patch(`/admin/coupons/${c.id}/`, { is_active: !c.is_active });
                      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
                    }}
                  >
                    {c.is_active ? "Deactivate" : "Activate"}
                  </Button>
                  <button
                    onClick={async () => {
                      await api.delete(`/admin/coupons/${c.id}/`);
                      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
