
"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import {
  DEFAULT_CURRENCY_INFO,
  DEFAULT_LOCATION,
} from "@/utils/constants";

import { detectLocationFromCoordinates } from "@/utils/location.utils";

interface DetectedLocationStore {
  // Location coordinates
  latitude: number | null;
  longitude: number | null;
  updatedAt: string | null;

  // Location and currency information
  isFetching: boolean;
  isLoaded: boolean;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
  currencyRate: number;

  // Actions
  setLocationFromCoordinates: (
    latitude: number,
    longitude: number,
    updatedAt?: string
  ) => boolean;

  setHasHydrated: (value: boolean) => void;
}

const initialState = {
  latitude: null,
  longitude: null,
  updatedAt: null,

  isFetching: false,
  isLoaded: false,

  countryCode: DEFAULT_LOCATION.countryCode,
  countryName: DEFAULT_LOCATION.countryName,

  currencyCode: DEFAULT_CURRENCY_INFO.code,
  currencySymbol: DEFAULT_CURRENCY_INFO.symbol,
  currencyRate: DEFAULT_CURRENCY_INFO.rate,
};

export const useDetectUserLocation =
  create<DetectedLocationStore>()(
    persist(
      (set) => ({
        ...initialState,

        setHasHydrated: (value) => {
          set({ isLoaded: value });
        },

        setLocationFromCoordinates: (
          latitude,
          longitude,
          updatedAt = new Date().toISOString()
        ) => {
          // Validate coordinates
          if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
          ) {
            return false;
          }

          // Detect country and currency
          const detectedLocation =
            detectLocationFromCoordinates(
              latitude,
              longitude
            );

          if (!detectedLocation) {
            return false;
          }

          // Update the entire store in one operation
          set({
            latitude,
            longitude,
            updatedAt,

            ...detectedLocation,

            isLoaded: true,
            isFetching: false,
          });

          return true;
        },
      }),

      {
        name: "user-location-store",

        storage: createJSONStorage(
          () => localStorage
        ),

        // Next.js: manually hydrate on the client
        skipHydration: true,

        version: 1,

        // Only persist actual location data
        partialize: (state) => ({
          latitude: state.latitude,
          longitude: state.longitude,
          updatedAt: state.updatedAt,

          countryCode: state.countryCode,
          countryName: state.countryName,

          currencyCode: state.currencyCode,
          currencySymbol: state.currencySymbol,
          currencyRate: state.currencyRate,
        }),

        // Called after localStorage hydration
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true);
        },
      }
    )
  );
