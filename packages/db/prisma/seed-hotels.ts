export interface SeedRoomType {
  code: string;
  name: string;
  description: string;
  maxGuests: number;
  bedConfig: string;
  basePriceMinor: number;
  amenities: string[];
  images: string[];
  rooms: string[];
}

export interface SeedHotel {
  slug: string;
  name: string;
  banglaName: string;
  zone: 'KOLATOLI' | 'SUGANDHA' | 'LABONI' | 'HIMCHARI' | 'PECHARDWIP' | 'INANI';
  address: string;
  latitude: number;
  longitude: number;
  starRating: number;
  featuredImage: string;
  galleryImages: string[];
  description: string;
  phone: string;
  email: string;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  nearestBeachCode: string;
  distanceMeters: number;
  isFeatured: boolean;
  roomTypes: SeedRoomType[];
}

export const HOTELS: SeedHotel[] = [
  {
    slug: 'sayeman-beach-resort',
    name: 'Sayeman Beach Resort',
    banglaName: 'সায়মন বিচ রিসোর্ট',
    zone: 'KOLATOLI',
    address: 'Marine Drive Road, Kolatoli Beach, Cox’s Bazar',
    latitude: 21.4143,
    longitude: 91.9843,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Iconic heritage luxury property situated directly on Kolatoli beachfront. Famous for unobstructed oceanfront panoramas, multi-tiered infinity pool overlooking the Bay of Bengal, and authentic coastal dining.',
    phone: '+880 1755-691917',
    email: 'reservation@sayemanresort.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Beachfront Infinity Pool',
      '100% Generator Backup',
      'High-Speed Wi-Fi',
      'Complimentary Buffet Breakfast',
      'Fitness Center & Spa',
      'Tourist Police Registry Verified',
      'Airport Shuttle Service',
    ],
    nearestBeachCode: 'KOL',
    distanceMeters: 50,
    isFeatured: true,
    roomTypes: [
      {
        code: 'SAY-DLX-SEA',
        name: 'Deluxe Sea View Room',
        description: 'Spacious king-bed bedroom with a private balcony facing the open ocean.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 1250000, // 12,500 BDT
        amenities: ['Sea View Balcony', 'King Bed', 'AC', 'Mini Bar', 'Bathtub'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['301', '302', '303', '304', '305'],
      },
      {
        code: 'SAY-EXEC-STE',
        name: 'Ocean Executive Suite',
        description: 'Corner panoramic suite with separate lounge, dining area, and master bath.',
        maxGuests: 3,
        bedConfig: '1 King Bed + Sofa Bed',
        basePriceMinor: 2200000, // 22,000 BDT
        amenities: ['Panoramic Sunset Balcony', 'Living Room', 'Espresso Machine', 'Jacuzzi'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['401', '402', '403'],
      },
      {
        code: 'SAY-SUP-HILL',
        name: 'Superior Hill View',
        description: 'Cozy coastal room looking toward the lush green Himchari hills.',
        maxGuests: 4,
        bedConfig: '2 Queen Beds',
        basePriceMinor: 950000, // 9,500 BDT
        amenities: ['Hill View Balcony', 'Double Queen Beds', 'Work Desk', 'Free Wi-Fi'],
        images: [
          'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['201', '202', '203'],
      },
    ],
  },
  {
    slug: 'ramada-by-wyndham',
    name: 'Ramada by Wyndham Kolatoli Beach',
    banglaName: 'রমাদা বাই উইন্ডহ্যাম কলাতলী',
    zone: 'KOLATOLI',
    address: 'Marine Drive Road, Kolatoli Sea Beach, Cox’s Bazar',
    latitude: 21.4192,
    longitude: 91.9821,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'International 5-star standard hotel offering modern upscale suites, rooftop infinity pool, panoramic sunset views, and easy walking access to Kolatoli point.',
    phone: '+880 1987-123456',
    email: 'info@ramadacoxsbazar.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Rooftop Swimming Pool',
      'Generator Backup',
      'Free High-Speed Wi-Fi',
      'Complimentary Breakfast',
      'Soundproof Rooms',
      '24/7 Room Service',
    ],
    nearestBeachCode: 'KOL',
    distanceMeters: 150,
    isFeatured: true,
    roomTypes: [
      {
        code: 'RAM-DLX-BALC',
        name: 'Deluxe Ocean Balcony',
        description: 'Contemporary room with private ocean-breeze balcony.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 900000,
        amenities: ['Balcony', 'AC', 'Rain Shower', 'Smart TV'],
        images: [
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['501', '502', '503', '504'],
      },
      {
        code: 'RAM-EXEC-KNG',
        name: 'Executive King Suite',
        description: 'High-floor suite with expansive ocean panorama and executive lounge access.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 1650000,
        amenities: ['Ocean Panorama', 'Bathtub', 'Espresso Maker', 'Lounge Access'],
        images: [
          'https://images.unsplash.com/photo-1598598795009-f80c5072e66c?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['601', '602'],
      },
    ],
  },
  {
    slug: 'hotel-seagull',
    name: 'Hotel Seagull Ltd.',
    banglaName: 'সিগাল হোটেল',
    zone: 'SUGANDHA',
    address: 'Hotel-Motel Zone, Sea Beach, Cox’s Bazar',
    latitude: 21.4255,
    longitude: 91.977,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'One of the most established 5-star resorts in Cox’s Bazar, surrounded by landscaped gardens with direct pathway access to Sugandha and Laboni beach.',
    phone: '+880 341-62480',
    email: 'booking@seagullhotelbd.com',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      'Expansive Outdoor Pool',
      'Lush Coastal Gardens',
      'Full Power Backup',
      '4 Specialty Restaurants',
      'Spa & Sauna',
      'Dedicated Parking',
    ],
    nearestBeachCode: 'SUG',
    distanceMeters: 200,
    isFeatured: true,
    roomTypes: [
      {
        code: 'SGL-DLX-SEA',
        name: 'Deluxe Sea Facing',
        description: 'Classic luxury room facing the sea gardens and beach.',
        maxGuests: 2,
        bedConfig: '1 King or 2 Twin Beds',
        basePriceMinor: 850000,
        amenities: ['Sea Facing', 'Balcony', 'AC', 'Free Breakfast'],
        images: [
          'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['210', '211', '212', '214'],
      },
      {
        code: 'SGL-ROYAL-STE',
        name: 'Royal Ocean Suite',
        description: 'Grand royal suite with master bedroom and sea-view sitting parlor.',
        maxGuests: 3,
        bedConfig: '1 King Bed',
        basePriceMinor: 1800000,
        amenities: ['Royal Parlor', 'Jacuzzi', 'VIP Amenities'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['510', '511'],
      },
    ],
  },
  {
    slug: 'ocean-paradise-hotel',
    name: 'Ocean Paradise Hotel & Resort',
    banglaName: 'ওশান প্যারাডাইস হোটেল',
    zone: 'SUGANDHA',
    address: 'Plot # 28-29, Hotel Motel Zone, Kolatoli Road, Cox’s Bazar',
    latitude: 21.4285,
    longitude: 91.9774,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Premier luxury resort featuring lavish interior architecture, renowned Kolabati restaurant, family entertainment zone, and close proximity to Sugandha.',
    phone: '+880 1938-846761',
    email: 'reservation@oceanparadisehotel.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Huge Swimming Pool',
      'Kids Play Zone',
      'Multiple Fine-Dining Outlets',
      'Continuous Generator Backup',
      'High-Speed Wi-Fi',
    ],
    nearestBeachCode: 'SUG',
    distanceMeters: 350,
    isFeatured: true,
    roomTypes: [
      {
        code: 'OP-PREM-SEA',
        name: 'Premium Sea View',
        description:
          'Elegantly appointed bedroom with floor-to-ceiling glass looking out at the bay.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 950000,
        amenities: ['Floor-to-Ceiling Windows', 'AC', 'Free Buffet Breakfast'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['315', '316', '317', '318'],
      },
      {
        code: 'OP-HONEY-STE',
        name: 'Honeymoon Suite',
        description: 'Romantic sea-view suite with jacuzzi bath and complimentary floral welcome.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 2000000,
        amenities: ['Jacuzzi Bath', 'Romantic Decor', 'Sunset Balcony'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['701', '702'],
      },
    ],
  },
  {
    slug: 'hotel-the-cox-today',
    name: 'Hotel The Cox Today',
    banglaName: 'হোটেল দ্য কক্স টুডে',
    zone: 'SUGANDHA',
    address: 'Plot-07, Road-02, Hotel Motel Zone, Kolatoli Road, Cox’s Bazar',
    latitude: 21.423,
    longitude: 91.9745,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Premier 5-star hotel offering temperature-controlled swimming pool, Thai spa, soundproof rooms, and vibrant rooftop barbeque dining.',
    phone: '+880 1755-598449',
    email: 'info@hotelthecoxtoday.com',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      'Temperature Controlled Pool',
      'Thai Spa & Sauna',
      'Rooftop BBQ Restaurant',
      'Generator Power Backup',
      'Meeting & Banquet Halls',
    ],
    nearestBeachCode: 'SUG',
    distanceMeters: 300,
    isFeatured: false,
    roomTypes: [
      {
        code: 'COX-EXEC-PREM',
        name: 'Executive Premier',
        description:
          'Comfortable executive room equipped with work station and ergonomic amenities.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 800000,
        amenities: ['AC', 'Work Desk', 'Mini Bar', 'Free Breakfast'],
        images: [
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['405', '406', '407'],
      },
      {
        code: 'COX-PRES-STE',
        name: 'Presidential Suite',
        description:
          'Expansive 2-bedroom suite designed for VIP dignitaries and luxury family vacations.',
        maxGuests: 4,
        bedConfig: '2 King Beds',
        basePriceMinor: 2200000,
        amenities: ['2 Master Bedrooms', 'Dining Table', 'Butler Service'],
        images: [
          'https://images.unsplash.com/photo-1598598795009-f80c5072e66c?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['801'],
      },
    ],
  },
  {
    slug: 'long-beach-hotel',
    name: 'Long Beach Hotel',
    banglaName: 'লং বিচ হোটেল',
    zone: 'SUGANDHA',
    address: '14 Kalatoli Road, Hotel-Motel Zone, Cox’s Bazar',
    latitude: 21.4261,
    longitude: 91.9782,
    starRating: 4,
    featuredImage:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Popular upscale hotel recognized for its indoor heated pool, state-of-the-art fitness club, and famous Cozy Sizzler buffet spreads.',
    phone: '+880 1730-338906',
    email: 'info@longbeachhotel.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Indoor Heated Pool',
      'Modern Health Club',
      'Full Generator Backup',
      'Wi-Fi in All Areas',
      'Business Center',
    ],
    nearestBeachCode: 'SUG',
    distanceMeters: 400,
    isFeatured: false,
    roomTypes: [
      {
        code: 'LBH-PREM-DLX',
        name: 'Premier Deluxe',
        description: 'Modern hotel room with warm decor and city/beachside orientation.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 650000,
        amenities: ['AC', 'Free Breakfast', 'Smart TV', 'Tea Maker'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['301', '302', '303'],
      },
      {
        code: 'LBH-EXEC-STE',
        name: 'Executive Suite',
        description: 'Generous suite featuring a separate parlor and complimentary spa access.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 1400000,
        amenities: ['Living Room', 'Bathtub', 'Spa Pass Included'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['601', '602'],
      },
    ],
  },
  {
    slug: 'prime-park-hotel',
    name: 'Prime Park Hotel',
    banglaName: 'প্রাইম পার্ক হোটেল',
    zone: 'KOLATOLI',
    address: 'Plot 58, Block C, Kolatoli, Hotel Motel Zone, Cox’s Bazar',
    latitude: 21.4205,
    longitude: 91.975,
    starRating: 3,
    featuredImage:
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'High-value modern 3-star property offering clean, air-conditioned rooms, reliable generator backup, and warm hospitality near Kolatoli circle.',
    phone: '+880 1776-888999',
    email: 'info@hotelprimepark.com',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      '100% Power Generator Backup',
      'Complimentary Breakfast',
      'High Speed Wi-Fi',
      'Rooftop BBQ Grill',
      '24-Hour Front Desk',
    ],
    nearestBeachCode: 'KOL',
    distanceMeters: 250,
    isFeatured: false,
    roomTypes: [
      {
        code: 'PPH-DLX-DBL',
        name: 'Deluxe Double',
        description: 'Clean, comfortable double room with private bath and AC.',
        maxGuests: 2,
        bedConfig: '1 Double Bed',
        basePriceMinor: 380000,
        amenities: ['AC', 'Free Wi-Fi', 'Complimentary Breakfast'],
        images: [
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['101', '102', '103', '104'],
      },
      {
        code: 'PPH-SUP-DLX',
        name: 'Super Deluxe Balcony',
        description: 'Upper floor room featuring a private sitting balcony.',
        maxGuests: 3,
        bedConfig: '1 Queen + 1 Single Bed',
        basePriceMinor: 550000,
        amenities: ['Balcony', 'AC', 'Free Breakfast', 'Smart TV'],
        images: [
          'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['201', '202'],
      },
    ],
  },
  {
    slug: 'hotel-shaibal',
    name: 'Hotel Shaibal (Parjatan)',
    banglaName: 'হোটেল শৈবাল (পর্যটন)',
    zone: 'LABONI',
    address: 'Laboni Point, Motsho Bhaban Road, Cox’s Bazar',
    latitude: 21.4312,
    longitude: 91.9715,
    starRating: 3,
    featuredImage:
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'The pioneer Bangladesh Parjatan Corporation heritage hotel nestled among tranquil pine trees and a sprawling golf course next to Laboni Beach.',
    phone: '+880 341-63274',
    email: 'shaibal@parjatan.gov.bd',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      'Historic Pine Grove Gardens',
      'Parjatan Golf Course Access',
      'On-site Restaurant',
      'Generator Backup',
      'Ample Vehicle Parking',
    ],
    nearestBeachCode: 'LAB',
    distanceMeters: 150,
    isFeatured: false,
    roomTypes: [
      {
        code: 'SHB-STD-AC',
        name: 'Standard AC Twin',
        description: 'Authentic government guest room with AC and garden views.',
        maxGuests: 2,
        bedConfig: '2 Twin Beds',
        basePriceMinor: 350000,
        amenities: ['AC', 'Garden View', 'Desk'],
        images: [
          'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['11', '12', '14', '15'],
      },
      {
        code: 'SHB-PARJ-STE',
        name: 'Parjatan Cottage Suite',
        description: 'Detached cottage nestled in the trees with peaceful privacy.',
        maxGuests: 3,
        bedConfig: '1 King + 1 Twin',
        basePriceMinor: 750000,
        amenities: ['Private Veranda', 'Pine Grove View', 'Living Space'],
        images: [
          'https://images.unsplash.com/photo-1598598795009-f80c5072e66c?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['21', '22'],
      },
    ],
  },
  {
    slug: 'hotel-kallol',
    name: 'Hotel Kallol',
    banglaName: 'হোটেল কল্লোল',
    zone: 'LABONI',
    address: 'Laboni Point Sea Beach Road, Cox’s Bazar',
    latitude: 21.4298,
    longitude: 91.972,
    starRating: 3,
    featuredImage:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Beloved family-oriented hotel steps away from the Laboni beach market, featuring the famed Kasundi Restaurant and direct beach views.',
    phone: '+880 1714-044181',
    email: 'info@hotelkallol.com',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      'Kasundi Traditional Bengali Restaurant',
      'Beach Facing Balconies',
      'Full Generator Backup',
      'Free Wi-Fi',
      'Direct Sand Access',
    ],
    nearestBeachCode: 'LAB',
    distanceMeters: 100,
    isFeatured: false,
    roomTypes: [
      {
        code: 'KAL-SEA-BALC',
        name: 'Sea View Balcony',
        description: 'Listen to the waves roll in from your private sea-facing terrace.',
        maxGuests: 2,
        bedConfig: '1 Queen Bed',
        basePriceMinor: 450000,
        amenities: ['Direct Sea View', 'Balcony', 'AC'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['201', '202', '203'],
      },
      {
        code: 'KAL-FAM-DLX',
        name: 'Family Super Deluxe',
        description: 'Large room designed for traveling families with 2 double beds.',
        maxGuests: 4,
        bedConfig: '2 Double Beds',
        basePriceMinor: 700000,
        amenities: ['Family Setup', 'AC', 'Mini Fridge'],
        images: [
          'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['301', '302'],
      },
    ],
  },
  {
    slug: 'neeshorgo-hotel-resort',
    name: 'Neeshorgo Hotel & Resort Ltd.',
    banglaName: 'নিসর্গ হোটেল ও রিসোর্ট',
    zone: 'HIMCHARI',
    address: 'Plot No. 492, Marine Drive Road, Cox’s Bazar',
    latitude: 21.405,
    longitude: 91.9775,
    starRating: 4,
    featuredImage:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Spectacular boutique cliff resort where lush green hills converge with the blue sea. Known for dramatic 360-degree vistas and a glass rooftop infinity pool.',
    phone: '+880 1819-012345',
    email: 'reservation@neeshorgo.com.bd',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Rooftop Oceanview Infinity Pool',
      '360° Hill & Sea Panorama Deck',
      'Standby Generator System',
      'Sky Lounge Restaurant',
      'Serene Non-Crowded Vibe',
    ],
    nearestBeachCode: 'HIM',
    distanceMeters: 300,
    isFeatured: true,
    roomTypes: [
      {
        code: 'NEE-PAN-OCEAN',
        name: 'Panoramic Cliff & Ocean View',
        description: 'Stunning double-aspect room overlooking Marine Drive and the ocean waves.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 750000,
        amenities: ['Cliff & Ocean Panorama', 'Balcony', 'AC', 'Free Breakfast'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['301', '302', '303'],
      },
      {
        code: 'NEE-CLOUD-STE',
        name: 'Neeshorgo Cloud Suite',
        description: 'Top floor penthouse suite with private wrap-around terrace.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 1450000,
        amenities: ['Penthouse Terrace', 'Jacuzzi', 'Express VIP Check-in'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['501', '502'],
      },
    ],
  },
  {
    slug: 'mermaid-beach-resort',
    name: 'Mermaid Beach Resort',
    banglaName: 'মারমেইড বিচ রিসোর্ট',
    zone: 'PECHARDWIP',
    address: 'Pechardwip, Marine Drive, Cox’s Bazar',
    latitude: 21.365,
    longitude: 91.971,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Internationally acclaimed eco-luxury resort crafted from natural timber and thatch, tucked away in an exclusive private coastal cove with organic dining.',
    phone: '+880 1841-416464',
    email: 'info@mermaidecoresort.com',
    checkInTime: '14:00',
    checkOutTime: '12:00',
    amenities: [
      'Private Isolated Beach Cove',
      'Artistic Wooden Architecture',
      'Farm-to-Table Organic Restaurant',
      'Yoga & Wellness Pavilion',
      'Eco-Friendly Solar & Generator Power',
    ],
    nearestBeachCode: 'HIM',
    distanceMeters: 50,
    isFeatured: true,
    roomTypes: [
      {
        code: 'MRM-BEACH-VIL',
        name: 'Beachfront Wooden Villa',
        description: 'Standalone teakwood villa on the beach sand with an open hammock veranda.',
        maxGuests: 2,
        bedConfig: '1 King Canopy Bed',
        basePriceMinor: 1600000,
        amenities: ['Direct Sand Steps', 'Hammock Veranda', 'Open-Air Shower'],
        images: [
          'https://images.unsplash.com/photo-1598598795009-f80c5072e66c?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['Villa 101', 'Villa 102', 'Villa 103'],
      },
      {
        code: 'MRM-POOL-VIL',
        name: 'Private Pool Villa Suite',
        description: 'Exquisite eco villa with its own private plunge pool and garden courtyard.',
        maxGuests: 3,
        bedConfig: '1 King Bed',
        basePriceMinor: 2800000,
        amenities: ['Private Plunge Pool', 'Courtyard Garden', 'Personal Butler'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['Villa 201', 'Villa 202'],
      },
    ],
  },
  {
    slug: 'sea-pearl-beach-resort',
    name: 'Sea Pearl Beach Resort & Spa',
    banglaName: 'সি পার্ল বিচ রিসোর্ট অ্যান্ড স্পা',
    zone: 'INANI',
    address: 'Jaliapalong, Inani, Ukhia, Cox’s Bazar',
    latitude: 21.2855,
    longitude: 91.9388,
    starRating: 5,
    featuredImage:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Massive 15-acre 5-star destination resort on Inani Coral Beach. Boasts a private water park, dual mega pools, 6 restaurants, tennis courts, and 3D cinema.',
    phone: '+880 1844-016001',
    email: 'stay@seapearlcoxsbazar.com',
    checkInTime: '14:00',
    checkOutTime: '11:00',
    amenities: [
      'Private Inani Beach Access',
      'Water Park & Wave Pool',
      'Dual Olympic Swimming Pools',
      'Helipad Facility',
      'Full Scale Luxury Spa',
      'Continuous Generator Backup',
    ],
    nearestBeachCode: 'INA',
    distanceMeters: 50,
    isFeatured: true,
    roomTypes: [
      {
        code: 'SPL-SUP-OCEAN',
        name: 'Superior Ocean Facing',
        description: 'Luxurious resort room offering uninterrupted views of the Inani coral reefs.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 1100000,
        amenities: ['Coral Beach View', 'Balcony', 'Bathtub', 'Free Waterpark Entry'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['401', '402', '403', '404'],
      },
      {
        code: 'SPL-ROYAL-SPA',
        name: 'Royal Spa Suite',
        description: 'Master suite featuring in-room hydrotherapy tub and panoramic sunset vista.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 2600000,
        amenities: ['Hydrotherapy Tub', 'VIP Lounge', 'Sunset Terrace'],
        images: [
          'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['701', '702'],
      },
    ],
  },
  {
    slug: 'baywatch-resort',
    name: 'Baywatch Cox’s Bazar',
    banglaName: 'বে ওয়াচ রিসোর্ট ইনানী',
    zone: 'INANI',
    address: 'Marine Drive Road, Inani Beach, Ukhia, Cox’s Bazar',
    latitude: 21.291,
    longitude: 91.9402,
    starRating: 4,
    featuredImage:
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    galleryImages: [
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',
    ],
    description:
      'Peaceful 4-star coastal retreat along the coral sands of Inani, celebrated for tranquil sunset decks, uncrowded beachfront, and personalized service.',
    phone: '+880 1888-554433',
    email: 'info@baywatchresortbd.com',
    checkInTime: '13:00',
    checkOutTime: '11:00',
    amenities: [
      'Inani Sunset Deck',
      'Beachside BBQ Dining',
      'Full Power Backup',
      'Complimentary Wi-Fi',
      'Free Parking',
    ],
    nearestBeachCode: 'INA',
    distanceMeters: 80,
    isFeatured: false,
    roomTypes: [
      {
        code: 'BYW-CORAL-STE',
        name: 'Coral View Suite',
        description: 'Bright suite with wide picture windows capturing the coral rocks of Inani.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 650000,
        amenities: ['Coral Sea View', 'AC', 'Mini Fridge'],
        images: [
          'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['201', '202', '203'],
      },
      {
        code: 'BYW-SUNSET-DLX',
        name: 'Sunset Deluxe Balcony',
        description: 'Prime west-facing room with an open terrace to watch the sunset.',
        maxGuests: 2,
        bedConfig: '1 King Bed',
        basePriceMinor: 900000,
        amenities: ['Sunset Terrace', 'AC', 'Breakfast Included'],
        images: [
          'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80',
        ],
        rooms: ['301', '302'],
      },
    ],
  },
];
