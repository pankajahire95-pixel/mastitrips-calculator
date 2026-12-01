import { MasterCalculationResult, PackageData } from '../types';
import {
  calculateActivityItemCost,
  calculateFlightTrainFareItemCost,
  calculateHotelItemCost,
  calculateMealItemCost,
  calculateOtherServiceItemCost,
  calculateVehicleItemCost,
} from '../engine/calculator';
import { formatINR, formatDateDDMMYYYY } from './formatters';

export type WhatsAppQuoteMode = 'without_rates' | 'with_rates';

export function generateWhatsAppQuotation(
  packageData: PackageData,
  calculation: MasterCalculationResult,
  mode: WhatsAppQuoteMode
): string {
  const { packageDetails, pax, roomAllocation, hotels, vehicles, meals, activities, flightTrainFares, otherServices } =
    packageData;
  const withRates = mode === 'with_rates';
  const lines: string[] = [];

  // Header
  lines.push(`🌴 *MASTITRIPS — TOUR QUOTATION* 🌴`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`*Package:* ${packageDetails.packageName || 'Domestic Tour Package'}`);
  if (packageDetails.destination) {
    lines.push(`📍 *Route:* ${packageDetails.destination}`);
  }
  if (packageDetails.travelDate) {
    lines.push(`📅 *Travel Date:* ${formatDateDDMMYYYY(packageDetails.travelDate)}`);
  }
  lines.push(`🌙 *Duration:* ${packageDetails.nights || 0} Nights / ${packageDetails.days || 1} Days`);

  // Travellers
  const paxParts: string[] = [];
  if (pax.adults > 0) paxParts.push(`${pax.adults} Adult${pax.adults > 1 ? 's' : ''}`);
  if (pax.children > 0) paxParts.push(`${pax.children} Child${pax.children > 1 ? 'ren' : ''}`);
  if (pax.infants > 0) paxParts.push(`${pax.infants} Infant${pax.infants > 1 ? 's' : ''}`);
  lines.push(`👥 *Travellers:* ${paxParts.join(', ') || '0 Pax'} (Total: ${calculation.totalPax} Pax)`);

  // Room Allocation
  const roomParts: string[] = [];
  if (roomAllocation?.doubleRooms > 0) roomParts.push(`${roomAllocation.doubleRooms} Double`);
  if (roomAllocation?.tripleRooms > 0) roomParts.push(`${roomAllocation.tripleRooms} Triple`);
  if (roomAllocation?.quadRooms > 0) roomParts.push(`${roomAllocation.quadRooms} Quad`);
  if (roomParts.length > 0) {
    lines.push(`🛏️ *Room Allocation:* ${roomParts.join(' + ')}`);
  }

  // 1. Hotels
  if (hotels.length > 0) {
    lines.push(``);
    lines.push(`🏨 *ACCOMMODATION DETAILS*`);
    hotels.forEach((h, i) => {
      const calc = calculateHotelItemCost(h, roomAllocation);
      const opt = calc.selectedOption;
      const hotelName = opt?.hotelName || h.hotelName || 'Standard Hotel';
      const roomCat = opt?.roomCategory || h.roomCategory || 'Deluxe Room';
      const plan = opt?.mealPlan || h.mealPlan || 'CP';
      const rateSuffix = withRates ? ` — *${formatINR(calc.totalCost)}*` : '';
      lines.push(
        `${i + 1}. *${h.destination || 'Destination'}* (${h.nights || 1}N): ${hotelName} | ${roomCat} | ${plan}${rateSuffix}`
      );
    });
    if (withRates) {
      lines.push(`_Hotels Subtotal: ${formatINR(calculation.categoryTotals.hotels)}_`);
    }
  }

  // 2. Vehicles
  if (vehicles.length > 0) {
    lines.push(``);
    lines.push(`🚗 *TRANSPORT & TRANSFERS*`);
    vehicles.forEach((v, i) => {
      const cost = calculateVehicleItemCost(v);
      const basisLabel =
        v.costingBasis === 'per_day'
          ? `${v.numberOfVehicles} × ${v.numberOfDays} Days`
          : v.costingBasis === 'per_trip'
          ? `${v.numberOfVehicles} Vehicle (Per Trip)`
          : `Fixed`;
      const rateSuffix = withRates ? ` — *${formatINR(cost)}*` : '';
      lines.push(`${i + 1}. ${v.vehicleName || v.vehicleType} (${basisLabel})${rateSuffix}`);
    });
    if (withRates) {
      lines.push(`_Transport Subtotal: ${formatINR(calculation.categoryTotals.vehicles)}_`);
    }
  }

  // 3. Meals
  if (meals.length > 0) {
    lines.push(``);
    lines.push(`🍽️ *MEALS & CATERING*`);
    meals.forEach((m, i) => {
      const cost = calculateMealItemCost(m, pax);
      const rateSuffix = withRates ? ` — *${formatINR(cost)}*` : '';
      lines.push(`${i + 1}. ${m.mealName || m.mealType} (${m.mealType}, ${m.numberOfMeals}x)${rateSuffix}`);
    });
    if (withRates) {
      lines.push(`_Meals Subtotal: ${formatINR(calculation.categoryTotals.meals)}_`);
    }
  }

  // 4. Activities
  if (activities.length > 0) {
    lines.push(``);
    lines.push(`🎟️ *ACTIVITIES & SIGHTSEEING*`);
    activities.forEach((a, i) => {
      const cost = calculateActivityItemCost(a, pax.childPercentage);
      const city = a.destination ? ` (${a.destination})` : '';
      const rateSuffix = withRates ? ` — *${formatINR(cost)}*` : '';
      lines.push(`${i + 1}. ${a.activityName || 'Activity'}${city}${rateSuffix}`);
    });
    if (withRates) {
      lines.push(`_Activities Subtotal: ${formatINR(calculation.categoryTotals.activities)}_`);
    }
  }

  // 5. Flight / Train
  if ((flightTrainFares || []).length > 0) {
    lines.push(``);
    lines.push(`✈️ *FLIGHT / TRAIN / TRANSIT*`);
    flightTrainFares.forEach((f, i) => {
      const cost = calculateFlightTrainFareItemCost(f, pax.childPercentage);
      const num = f.flightOrTrainNumber ? ` (${f.flightOrTrainNumber})` : '';
      const rateSuffix = withRates ? ` — *${formatINR(cost)}*` : '';
      lines.push(`${i + 1}. ${f.transportType}: ${f.sector || 'Sector'}${num}${rateSuffix}`);
    });
    if (withRates) {
      lines.push(`_Transit Subtotal: ${formatINR(calculation.categoryTotals.flightTrainFares)}_`);
    }
  }

  // 6. Other Services
  if (otherServices.length > 0) {
    lines.push(``);
    lines.push(`✨ *OTHER INCLUSIONS*`);
    otherServices.forEach((o, i) => {
      const cost = calculateOtherServiceItemCost(o);
      const notes = o.notes ? ` (${o.notes})` : '';
      const rateSuffix = withRates ? ` — *${formatINR(cost)}*` : '';
      lines.push(`${i + 1}. ${o.serviceName || 'Service'} × ${o.quantity}${notes}${rateSuffix}`);
    });
    if (withRates) {
      lines.push(`_Other Services Subtotal: ${formatINR(calculation.categoryTotals.otherServices)}_`);
    }
  }

  // Final Pricing Summary
  lines.push(``);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  if (withRates) {
    lines.push(`💼 *COST & QUOTATION SUMMARY*`);
    lines.push(`• Total Net Cost: ${formatINR(calculation.totalNetCost)}`);
    lines.push(`• Service Charge / Markup: ${formatINR(calculation.profit)}`);
    lines.push(`• *Total Package Cost:* *${formatINR(calculation.sellingPrice)}*`);
  } else {
    lines.push(`💰 *PACKAGE COST*`);
  }

  if (pax.adults > 0) {
    lines.push(`• *Per Adult:* *${formatINR(calculation.adultSellingPrice)}*`);
  }
  if (pax.children > 0) {
    lines.push(`• *Per Child:* *${formatINR(calculation.childSellingPrice)}*`);
  }
  if (pax.infants > 0) {
    lines.push(`• *Per Infant:* *${formatINR(calculation.infantSellingPrice)}*`);
  }
  if (!withRates) {
    lines.push(`• *Total Package Cost:* *${formatINR(calculation.sellingPrice)}*`);
  }

  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`_Thank you for choosing MastiTrips!_`);

  return lines.join('\n');
}
