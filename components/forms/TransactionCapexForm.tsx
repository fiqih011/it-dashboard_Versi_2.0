"use client";

import { useState } from "react";

export type TransactionCapexFormData = {
  transactionId?: string;
  budgetPlanCapexId?: string;

  vendor: string;
  requester: string;

  projectCode: string;
  noUi: string;

  prNumber: string;
  poType: string;
  poNumber: string;
  documentGR: string;

  description: string;
  assetNumber: string;

  qty: number;
  amount: string;

  submissionDate: string;
  approvedDate: string;

  deliveryStatus: string;

  opexCapex: string;
  oc: string;
  ccLob: string;

  status: string;
  notes: string;
};

type Props = {
  initialData: TransactionCapexFormData;
  remainingBudget?: string;
  onSubmit: (data: TransactionCapexFormData) => void | Promise<void>;
  onCancel: () => void;
};

export default function TransactionCapexForm({
  initialData,
  remainingBudget,
  onSubmit,
  onCancel,
}: Props) {
  const [formData, setFormData] =
    useState<TransactionCapexFormData>(initialData);

  const [submitting, setSubmitting] = useState(false);

  function handleChange(
    key: keyof TransactionCapexFormData,
    value: string | number
  ) {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setSubmitting(true);

    try {
      await onSubmit(formData);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">

      {/* SECTION 1 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">
            1
          </span>
          Basic Information
        </h3>

        <div className="grid grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Vendor <span className="text-red-500">*</span>
            </label>

            <input
              type="text"
              required
              value={formData.vendor}
              onChange={(e) => handleChange("vendor", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Vendor name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Requester <span className="text-red-500">*</span>
            </label>

            <input
              type="text"
              required
              value={formData.requester}
              onChange={(e) => handleChange("requester", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Requester name"
            />
          </div>

        </div>
      </div>

      {/* SECTION 2 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-sm font-bold">
            2
          </span>
          Project & Asset
        </h3>

        <div className="grid grid-cols-2 gap-4">

          <input
            type="text"
            value={formData.projectCode}
            onChange={(e) => handleChange("projectCode", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="Project code"
          />

          <input
            type="text"
            value={formData.assetNumber}
            onChange={(e) => handleChange("assetNumber", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="Asset number"
          />

          <input
            type="text"
            value={formData.noUi}
            onChange={(e) => handleChange("noUi", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="UI number"
          />

        </div>
      </div>

      {/* SECTION 3 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-sm font-bold">
            3
          </span>
          Purchase Documents
        </h3>

        <div className="grid grid-cols-2 gap-4">

          <select
            required
            value={formData.poType}
            onChange={(e) => handleChange("poType", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="">Select type</option>
            <option value="PO">PO</option>
            <option value="NON_PO">Non PO</option>
          </select>

          <input
            type="text"
            value={formData.prNumber}
            onChange={(e) => handleChange("prNumber", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="PR number"
          />

          <input
            type="text"
            value={formData.poNumber}
            onChange={(e) => handleChange("poNumber", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="PO number"
          />

          <input
            type="text"
            value={formData.documentGR}
            onChange={(e) => handleChange("documentGR", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            placeholder="GR number"
          />

        </div>
      </div>

      {/* SECTION 4 */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 shadow-sm">

        <textarea
          value={formData.description}
          onChange={(e) => handleChange("description", e.target.value)}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md"
          placeholder="Item description"
        />

        <div className="grid grid-cols-2 gap-4 mt-4">

          <input
            type="number"
            min="1"
            value={formData.qty}
            onChange={(e) => handleChange("qty", Number(e.target.value))}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          />

          <input
            type="number"
            required
            min="0"
            value={formData.amount}
            onChange={(e) => handleChange("amount", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          />

        </div>

      </div>

      {/* SECTION 5 */}
      <div className="grid grid-cols-2 gap-4">

        <input
          type="date"
          value={formData.submissionDate}
          onChange={(e) => handleChange("submissionDate", e.target.value)}
          className="border px-3 py-2 rounded-md"
        />

        <input
          type="date"
          value={formData.approvedDate}
          onChange={(e) => handleChange("approvedDate", e.target.value)}
          className="border px-3 py-2 rounded-md"
        />

        <input
          type="text"
          value={formData.deliveryStatus}
          onChange={(e) => handleChange("deliveryStatus", e.target.value)}
          placeholder="Delivery Status"
          className="border px-3 py-2 rounded-md"
        />

        <select
          required
          value={formData.status}
          onChange={(e) => handleChange("status", e.target.value)}
          className="border px-3 py-2 rounded-md"
        >
          <option value="">Select status</option>
          <option value="Approved">Approved</option>
          <option value="Pending">Pending</option>
          <option value="In Progres">In Progress</option>
        </select>

      </div>

      {/* NOTES */}
      <textarea
        value={formData.notes}
        onChange={(e) => handleChange("notes", e.target.value)}
        rows={4}
        className="w-full px-3 py-2 border border-gray-300 rounded-md"
        placeholder="Additional notes"
      />

      {/* ACTION */}
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">

        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="px-6 py-2 border border-gray-300 rounded-lg"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg"
        >
          {submitting ? "Saving..." : "Save Changes"}
        </button>

      </div>

    </form>
  );
}