import apiClient from "./apiClient";
import type { Tariff } from "@/types";

export type TariffProvider = "yookassa" | "telegram_stars";

export const getTariffs = async (
  provider: TariffProvider = "yookassa",
): Promise<Tariff[]> => {
  const response = await apiClient.get<Tariff[]>("/tariffs/", {
    params: { provider },
  });
  return response.data;
};

export const createPayment = async (
  tariffId: number,
): Promise<{ transaction_id: string; payment_url: string }> => {
  const response = await apiClient.post("/payments/create/", {
    tariff_id: tariffId,
  });
  return response.data;
};

export const createStarsPayment = async (
  tariffId: number,
): Promise<{ transaction_id: string; invoice_url: string }> => {
  const response = await apiClient.post("/payments/stars/create/", {
    tariff_id: tariffId,
  });
  return response.data;
};

export const getPaymentStatus = async (
  transactionId: string,
): Promise<{ status: "pending" | "success" | "failed" }> => {
  const response = await apiClient.get(`/payments/${transactionId}/status/`);
  return response.data;
};