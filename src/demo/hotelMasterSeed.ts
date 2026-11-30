import { MasterHotel } from '../types';

export function getSeedMasterHotels(): MasterHotel[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'mh_udaipur_1',
      destination: 'Udaipur',
      hotelName: 'Hotel Lakend',
      starCategory: '4 Star',
      location: 'Fateh Sagar Lake',
      supplierName: 'Mewar Hospitality B2B',
      supplierContact: '+91 98290 11223',
      notes: 'Lake-facing rooms available on supplement',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_ud_1',
          name: 'Deluxe Room',
          rates: [
            { id: 'sr_1', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'EP', doubleRate: 3800, extraBedRate: 1200 },
            { id: 'sr_2', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 4400, extraBedRate: 1400 },
            { id: 'sr_3', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'MAP', doubleRate: 5400, extraBedRate: 1800 },
            { id: 'sr_4', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'CP', doubleRate: 6200, extraBedRate: 1800 },
            { id: 'sr_5', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'MAP', doubleRate: 7400, extraBedRate: 2200 },
          ],
        },
        {
          id: 'rc_ud_2',
          name: 'Super Deluxe Lake View',
          rates: [
            { id: 'sr_6', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 5600, extraBedRate: 1600 },
            { id: 'sr_7', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'MAP', doubleRate: 6800, extraBedRate: 2000 },
            { id: 'sr_8', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'CP', doubleRate: 7800, extraBedRate: 2100 },
          ],
        },
      ],
      rateHistory: [
        {
          id: 'rh_ud_1',
          recordedAt: now,
          roomCategory: 'Deluxe Room',
          mealPlan: 'CP',
          seasonName: 'Standard',
          doubleRate: 4400,
          extraBedRate: 1400,
          note: 'Initial FY 26-27 contracted rate',
        },
      ],
    },
    {
      id: 'mh_udaipur_2',
      destination: 'Udaipur',
      hotelName: 'Udai Kothi',
      starCategory: 'Heritage',
      location: 'Chandpole',
      supplierName: 'Rajputana Stays',
      supplierContact: '+91 98291 44556',
      notes: 'Rooftop pool & heritage courtyard',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_ud_3',
          name: 'Deluxe Heritage',
          rates: [
            { id: 'sr_9', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 5200, extraBedRate: 1500 },
            { id: 'sr_10', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'CP', doubleRate: 7200, extraBedRate: 2000 },
            { id: 'sr_11', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'MAP', doubleRate: 8600, extraBedRate: 2400 },
          ],
        },
      ],
      rateHistory: [],
    },
    {
      id: 'mh_jodhpur_1',
      destination: 'Jodhpur',
      hotelName: 'Zone by The Park',
      starCategory: '4 Star',
      location: 'Ratanada',
      supplierName: 'Marwar DMC',
      supplierContact: '+91 98280 77889',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_jd_1',
          name: 'Deluxe Room',
          rates: [
            { id: 'sr_12', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 3900, extraBedRate: 1200 },
            { id: 'sr_13', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'MAP', doubleRate: 4900, extraBedRate: 1600 },
            { id: 'sr_14', seasonName: 'Peak', validFrom: '2026-10-01', validTo: '2027-03-31', mealPlan: 'CP', doubleRate: 5400, extraBedRate: 1500 },
          ],
        },
        {
          id: 'rc_jd_2',
          name: 'Premium Suite',
          rates: [
            { id: 'sr_15', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 6100, extraBedRate: 1800 },
          ],
        },
      ],
      rateHistory: [],
    },
    {
      id: 'mh_jaipur_1',
      destination: 'Jaipur',
      hotelName: 'Lemon Tree Premier',
      starCategory: '4 Star',
      location: 'Bani Park',
      supplierName: 'Pink City Holidays',
      supplierContact: '+91 98292 33445',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_jp_1',
          name: 'Deluxe Room',
          rates: [
            { id: 'sr_16', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'EP', doubleRate: 3400, extraBedRate: 1100 },
            { id: 'sr_17', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 4100, extraBedRate: 1300 },
            { id: 'sr_18', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'MAP', doubleRate: 5100, extraBedRate: 1700 },
            { id: 'sr_19', seasonName: 'Standard', validFrom: '2026-04-01', validTo: '2026-09-30', mealPlan: 'AP', doubleRate: 5900, extraBedRate: 2000 },
          ],
        },
      ],
      rateHistory: [],
    },
    {
      id: 'mh_shimla_1',
      destination: 'Shimla',
      hotelName: 'Snow Valley Resorts',
      starCategory: '3 Star',
      location: 'Ghora Chowki',
      supplierName: 'Himachal Direct B2B',
      supplierContact: '+91 98160 55667',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_sh_1',
          name: 'Deluxe Valley View',
          rates: [
            { id: 'sr_20', seasonName: 'Off-Season', validFrom: '2026-07-15', validTo: '2026-09-30', mealPlan: 'MAP', doubleRate: 3600, extraBedRate: 1200 },
            { id: 'sr_21', seasonName: 'Peak', validFrom: '2026-04-15', validTo: '2026-07-14', mealPlan: 'MAP', doubleRate: 5800, extraBedRate: 1700 },
          ],
        },
      ],
      rateHistory: [],
    },
    {
      id: 'mh_goa_1',
      destination: 'Goa',
      hotelName: 'Resort Rio',
      starCategory: '5 Star',
      location: 'Arpora, North Goa',
      supplierName: 'Konkan Travel Desk',
      supplierContact: '+91 98221 88990',
      isActive: true,
      createdAt: now,
      updatedAt: now,
      roomCategories: [
        {
          id: 'rc_goa_1',
          name: 'Luxury Room',
          rates: [
            { id: 'sr_22', seasonName: 'Off-Season', validFrom: '2026-06-01', validTo: '2026-09-30', mealPlan: 'CP', doubleRate: 4800, extraBedRate: 1500 },
            { id: 'sr_23', seasonName: 'Season', validFrom: '2026-10-01', validTo: '2026-12-19', mealPlan: 'CP', doubleRate: 7600, extraBedRate: 2200 },
            { id: 'sr_24', seasonName: 'Peak', validFrom: '2026-12-20', validTo: '2027-01-05', mealPlan: 'MAP', doubleRate: 12500, extraBedRate: 3500 },
          ],
        },
      ],
      rateHistory: [],
    },
  ];
}
