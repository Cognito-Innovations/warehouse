"use client";

import { create } from "zustand";
import {
  DEFAULT_CURRENCY_INFO,
  DEFAULT_LOCATION,
  LOCATION_STORAGE_KEY,
} from "@/utils/constants";
import { detectLocationFromCoordinates } from "@/utils/location.utils";

export const useDetectUserLocation = create<any>((set, get) => {
  let defaultLocation = {
      isFetching: false,
      isLoaded: true,
      countryCode: DEFAULT_LOCATION.countryCode,
      countryName: DEFAULT_LOCATION.countryName,
      currencyCode: DEFAULT_CURRENCY_INFO.code,
      currencySymbol: DEFAULT_CURRENCY_INFO.symbol,
      currencyRate: DEFAULT_CURRENCY_INFO.rate,
    };

  const getLocationBasedOnCord = (
    detectedLocation: object | null,
    fallbackLocation: typeof defaultLocation,
  ): typeof defaultLocation => {
    if (detectedLocation) {
      return {
        ...fallbackLocation,
        ...detectedLocation,
      };
    }

    return fallbackLocation;
  };

  const fetchLocationBasedOnUser = async () => {
    set({ isFetching: true });

    try {
      const savedLocation = window.localStorage.getItem(LOCATION_STORAGE_KEY);
      if (!savedLocation) {
        set(defaultLocation);
      }

      const coordinates = JSON.parse(savedLocation || "{}") as {
        latitude?: number;
        longitude?: number;
      };
      const detectedLocation = detectLocationFromCoordinates(
        coordinates?.latitude ?? 40.7128, //TODO: Set default to New York, US.
        coordinates?.longitude ?? -74.0060, //TODO: Set default to New York, US.
      );

      defaultLocation = getLocationBasedOnCord(detectedLocation, defaultLocation)
      set(defaultLocation);
    } catch {
      set(defaultLocation);
    }
  };

  return {
    ...defaultLocation,
    fetchLocationBasedOnUser,
  };
});