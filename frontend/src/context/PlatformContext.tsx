import React, { createContext, useContext, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Category, FAQItem, PlatformSettings } from "@/types";

interface PlatformContextValue {
  settings: PlatformSettings | null;
  faqs: FAQItem[];
  categories: Category[];
  demoMode: boolean;
  isLoading: boolean;
  refreshPlatform: () => void;
}

const PlatformContext = createContext<PlatformContextValue>({
  settings: null,
  faqs: [],
  categories: [],
  demoMode: false,
  isLoading: true,
  refreshPlatform: () => {},
});

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: pubData, isLoading: loadingPub } = useQuery({
    queryKey: ["public-settings"],
    queryFn: async () => (await api.get("/public/settings/")).data,
    staleTime: 60_000,
  });

  const { data: catsData } = useQuery({
    queryKey: ["public-categories"],
    queryFn: async () => (await api.get("/categories/")).data,
    staleTime: 120_000,
  });

  const settings: PlatformSettings | null = pubData?.settings || null;

  useEffect(() => {
    if (settings) {
      document.documentElement.style.setProperty("--brand-primary", settings.primary_color || "#6D28D9");
      document.documentElement.style.setProperty("--brand-primary-hover", settings.primary_hover_color || "#5B21B6");
      document.title = `${settings.company_name} — ${settings.tagline}`;
    }
  }, [settings]);

  const refreshPlatform = () => {
    queryClient.invalidateQueries({ queryKey: ["public-settings"] });
    queryClient.invalidateQueries({ queryKey: ["public-categories"] });
  };

  return (
    <PlatformContext.Provider
      value={{
        settings,
        faqs: pubData?.faqs || [],
        categories: catsData || [],
        demoMode: pubData?.demo_mode ?? false,
        isLoading: loadingPub,
        refreshPlatform,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  return useContext(PlatformContext);
}
