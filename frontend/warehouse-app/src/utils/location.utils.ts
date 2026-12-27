import { WORLD_BOUNDS } from "./constants";

type DetectedLocation = {
  currencyCode: string;
  currencySymbol: string;
  currencyRate: number;
};

type CoordinateBounds = {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
};

export const detectLocationFromCoordinates = (
  latitude: number,
  longitude: number,
): DetectedLocation | null => {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  if (isWithinBounds(latitude, longitude, WORLD_BOUNDS['MALDIVES'])) {
    return {
      currencyCode: "MVR",
      currencySymbol: "MVR",
      currencyRate: 15.41,
    };
  }

  if (isWithinBounds(latitude, longitude, WORLD_BOUNDS['SRI_LANKA'])) {
    return {
      currencyCode: "LKR",
      currencySymbol: "Rs",
      currencyRate: 333.57,
    };
  }

  if (isWithinBounds(latitude, longitude, WORLD_BOUNDS['INDIA'])) {
    return {
      currencyCode: "INR",
      currencySymbol: "₹",
      currencyRate: 92.86,
    };
  }

  if (isWithinBounds(latitude, longitude, WORLD_BOUNDS['US'])) {
    return {
      currencyCode: "USD",
      currencySymbol: "$",
      currencyRate: 1,
    };
  }
  
  return null;
};

const isWithinBounds = (
  latitude: number,
  longitude: number,
  bounds: CoordinateBounds,
) =>
  latitude >= bounds.minLatitude &&
  latitude <= bounds.maxLatitude &&
  longitude >= bounds.minLongitude &&
  longitude <= bounds.maxLongitude;