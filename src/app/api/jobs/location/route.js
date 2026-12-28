import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { findNearestKnownLocation } from "@/lib/jobs/gujarat-locations.mjs";

export async function POST(request) {
  const body=await request.json().catch(()=>null);
  if(!Number.isFinite(body?.lat)||!Number.isFinite(body?.lon))return NextResponse.json({success:false},{status:400});
  return locate(request,body.lat,body.lon);
}
export async function GET(request) {
  const {searchParams}=new URL(request.url);
  return locate(request,parseFloat(searchParams.get("lat")),parseFloat(searchParams.get("lon")));
}
async function locate(request,lat,lon) {
  const rateLimited = await enforceRateLimit(request, "job-reverse-geocode", {
    limit: 30,
    windowSeconds: 60,
  });
  if (rateLimited) return rateLimited;

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json(
      { success: false, message: "Valid latitude and longitude are required." },
      { status: 400 }
    );
  }

  let city = "";
  let district = "";
  let state = "";
  let country = "";

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", lat.toFixed(2));
    url.searchParams.set("lon", lon.toFixed(2));
    url.searchParams.set("addressdetails", "1");

    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "CareerSphere/1.0 (https://careersphere.local)",
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });

    if (response.ok) {
      const payload = await response.json();
      const addr = payload?.address || {};
      city = addr.city || addr.town || addr.village || addr.suburb || "";
      district = (addr.state_district || addr.county || "").replace(/\s+District$/i, "").trim();
      state = addr.state || "";
      country = addr.country || "";
    }
  } catch {
    // Fall back gracefully to nearest known location directory.
  }

  const nearest = findNearestKnownLocation(lat, lon);
  if (!city && nearest) city = "Near " + nearest.city;
  if (!district && nearest) district = nearest.district;
  if (!state && nearest) state = nearest.state;
  if (!country && nearest) country = nearest.country;

  const displayLabel = [city, district && district !== city ? district : "", state, country]
    .filter(Boolean)
    .join(", ");

  return NextResponse.json({
    success: true,
    location: {
      city,
      district,
      state,
      country,
      lat,
      lon,
      displayLabel: displayLabel || "Location detected",
    },
  });
}
