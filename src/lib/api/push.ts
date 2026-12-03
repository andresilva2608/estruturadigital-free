import api from "./client";

export const pushApi = {
  getVapidPublicKey: async (): Promise<{ publicKey: string }> => {
    const { data } = await api.get("/push/vapid-public-key");
    return data;
  },

  subscribe: async (subscription: PushSubscriptionJSON): Promise<{ success: boolean }> => {
    const { data } = await api.post("/push/subscribe", { subscription });
    return data;
  },

  unsubscribe: async (endpoint: string): Promise<{ success: boolean }> => {
    const { data } = await api.post("/push/unsubscribe", { endpoint });
    return data;
  },

  test: async (): Promise<{ success: boolean; sent: number; removed: number }> => {
    const { data } = await api.post("/push/test");
    return data;
  },
};

export default pushApi;
