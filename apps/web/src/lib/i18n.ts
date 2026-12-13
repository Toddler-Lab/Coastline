import type { ListingType } from '@coastline/api-contracts';
import { localizeDigits } from './format';

export const LANG_COOKIE = 'coastline_lang';

export const LANGUAGES = ['en', 'bn'] as const;
export type Language = (typeof LANGUAGES)[number];

export function parseLanguage(value: string | undefined): Language {
  return value === 'bn' ? 'bn' : 'en';
}

/** Persist the choice in a cookie so the server renders <html lang> on the next request. */
export function applyLanguage(lang: Language): void {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = lang;
}

type Entry = { en: string; bn: string };

/**
 * The EN/BN message catalogue for visitor surfaces. Keys are `area.name`; `{name}` placeholders
 * are filled by `translate`. Operator-entered text (alerts, rules, tips) is shown as entered.
 */
export const MESSAGES = {
  /* Navigation and chrome */
  'nav.explore': { en: 'Explore', bn: 'অন্বেষণ' },
  'nav.plan': { en: 'Plan', bn: 'পরিকল্পনা' },
  'nav.account': { en: 'Account', bn: 'অ্যাকাউন্ট' },
  'nav.trips': { en: 'Trips', bn: 'ট্রিপ' },
  'nav.inbox': { en: 'Inbox', bn: 'ইনবক্স' },
  'nav.profile': { en: 'Profile', bn: 'প্রোফাইল' },
  'nav.search': { en: 'Search', bn: 'অনুসন্ধান' },
  'nav.help': { en: 'Help', bn: 'সহায়তা' },
  'nav.main': { en: 'Main', bn: 'প্রধান' },
  'nav.home': { en: 'Coastline home', bn: 'কোস্টলাইন হোম' },
  'nav.language': { en: 'Language', bn: 'ভাষা' },
  'nav.unread': { en: '{count} unread', bn: '{count}টি অপঠিত' },
  'nav.skip': { en: 'Skip to content', bn: 'মূল অংশে যান' },
  'nav.offline': {
    en: 'You are offline. Saved tickets still open; booking needs a connection.',
    bn: 'আপনি অফলাইনে আছেন। সংরক্ষিত টিকিট খোলা যাবে; বুকিংয়ের জন্য সংযোগ লাগবে।',
  },

  /* Common UI */
  'common.back': { en: 'Back', bn: 'ফিরে যান' },
  'common.backToExplore': { en: 'Back to Explore', bn: 'অন্বেষণে ফিরে যান' },
  'common.backToHelp': { en: 'Back to Help', bn: 'সহায়তায় ফিরে যান' },
  'common.seeAll': { en: 'See all', bn: 'সব দেখুন' },
  'common.retry': { en: 'Try again', bn: 'আবার চেষ্টা করুন' },
  'common.loading': { en: 'Loading…', bn: 'লোড হচ্ছে…' },
  'common.save': { en: 'Save', bn: 'সংরক্ষণ' },
  'common.saved': { en: 'Saved', bn: 'সংরক্ষিত' },
  'common.cancel': { en: 'Cancel', bn: 'বাতিল' },
  'common.close': { en: 'Close', bn: 'বন্ধ করুন' },
  'common.continue': { en: 'Continue', bn: 'চালিয়ে যান' },
  'common.book': { en: 'Book', bn: 'বুক করুন' },
  'common.call': { en: 'Call {phone}', bn: '{phone} নম্বরে কল করুন' },
  'common.directions': { en: 'Directions', bn: 'দিকনির্দেশনা' },
  'common.openInMaps': { en: 'Open in Maps', bn: 'ম্যাপে খুলুন' },
  'common.free': { en: 'Free', bn: 'ফ্রি' },
  'common.today': { en: 'Today', bn: 'আজ' },
  'common.tomorrow': { en: 'Tomorrow', bn: 'আগামীকাল' },
  'common.yesterday': { en: 'Yesterday', bn: 'গতকাল' },
  'common.open24': { en: 'Open 24 hours', bn: '২৪ ঘণ্টা খোলা' },
  'common.openDaily': { en: 'Open daily', bn: 'প্রতিদিন খোলা' },
  'common.until': { en: 'Until {time}', bn: '{time} পর্যন্ত' },
  'common.perHour': { en: '/hr', bn: '/ঘণ্টা' },
  'common.perNight': { en: '/ night', bn: '/ রাত' },
  'common.perPerson': { en: '/ person', bn: '/ জন' },
  'common.destination': { en: 'Destination', bn: 'গন্তব্য' },
  'common.spot': { en: 'Spot', bn: 'স্পট' },
  'common.allDestinations': { en: 'All destinations', bn: 'সব গন্তব্য' },
  'common.errorTitle': { en: 'Something went wrong', bn: 'কিছু একটা সমস্যা হয়েছে' },
  'common.errorBody': {
    en: 'Please try again in a moment.',
    bn: 'অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।',
  },
  'common.offlineError': {
    en: 'We could not reach Coastline. Check your connection.',
    bn: 'কোস্টলাইনে সংযোগ করা যায়নি। আপনার ইন্টারনেট সংযোগ দেখুন।',
  },
  'common.notFound': { en: 'Not found', bn: 'পাওয়া যায়নি' },
  'common.empty': { en: 'Nothing here yet', bn: 'এখানে এখনো কিছু নেই' },

  /* Booking and payment statuses */
  'status.PENDING_PAYMENT': { en: 'Awaiting payment', bn: 'পেমেন্টের অপেক্ষায়' },
  'status.CONFIRMED': { en: 'Confirmed', bn: 'নিশ্চিত' },
  'status.CHECKED_IN': { en: 'Checked in', bn: 'চেক-ইন হয়েছে' },
  'status.COMPLETED': { en: 'Completed', bn: 'সম্পন্ন' },
  'status.CANCELLED': { en: 'Cancelled', bn: 'বাতিল' },
  'status.EXPIRED': { en: 'Expired', bn: 'মেয়াদোত্তীর্ণ' },
  'status.NO_SHOW': { en: 'No-show', bn: 'উপস্থিত হননি' },
  'status.REFUNDED': { en: 'Refunded', bn: 'ফেরত দেওয়া হয়েছে' },
  'status.OPEN': { en: 'Open', bn: 'চলমান' },
  'status.RESOLVED': { en: 'Resolved', bn: 'সমাধান হয়েছে' },
  'status.CLOSED': { en: 'Closed', bn: 'বন্ধ' },

  /* Services */
  'service.stay': { en: 'Stays', bn: 'থাকার জায়গা' },
  'service.food': { en: 'Food', bn: 'খাবার' },
  'service.sunbeds': { en: 'Sunbeds', bn: 'সানবেড' },
  'service.rides': { en: 'Rides', bn: 'রাইড' },
  'service.activities': { en: 'Activities', bn: 'অ্যাক্টিভিটি' },
  'service.photographers': { en: 'Photographers', bn: 'ফটোগ্রাফার' },

  /* Explore and destinations */
  'explore.title': { en: 'Explore Bangladesh', bn: 'বাংলাদেশ ঘুরে দেখুন' },
  'destinations.title': { en: 'Destinations', bn: 'গন্তব্যসমূহ' },
  'destinations.subtitle': {
    en: 'Pick a place, then a spot, then book what is there.',
    bn: 'একটি জায়গা বাছুন, তারপর একটি স্পট, তারপর সেখানে যা আছে বুক করুন।',
  },
  'destinations.pageTitle': { en: 'Destinations of Bangladesh', bn: 'বাংলাদেশের গন্তব্যসমূহ' },
  'destinations.pageSubtitle': {
    en: 'Explore regions, natural landscapes and tourist spots across Bangladesh',
    bn: 'বাংলাদেশজুড়ে অঞ্চল, প্রাকৃতিক দৃশ্য ও পর্যটন স্পট ঘুরে দেখুন',
  },
  'destinations.territory': { en: 'Territory {number}', bn: 'অঞ্চল {number}' },
  'destinations.bestSeason': { en: 'Best season', bn: 'ভ্রমণের সেরা সময়' },
  'destinations.gettingThere': { en: 'Getting there', bn: 'যেভাবে যাবেন' },
  'destinations.touristSpots': { en: 'Tourist spots ({count})', bn: 'পর্যটন স্পট ({count})' },
  'destinations.fullGuide': {
    en: 'Full region guide & bookings',
    bn: 'অঞ্চলের পূর্ণ গাইড ও বুকিং',
  },
  'destinations.spotCount': { en: '{count} spots', bn: '{count}টি স্পট' },
  'destinations.open': { en: 'Open {name}', bn: '{name} খুলুন' },
  'destinations.empty': {
    en: 'No destinations are published yet.',
    bn: 'এখনো কোনো গন্তব্য প্রকাশিত হয়নি।',
  },
  'destinations.loadError': {
    en: 'This destination could not be loaded',
    bn: 'এই গন্তব্যটি লোড করা যায়নি',
  },

  /* Spot hub */
  'spot.loadError': { en: 'This spot could not be loaded', bn: 'এই স্পটটি লোড করা যায়নি' },
  'spot.sunbedsFree': { en: '{count} free', bn: '{count}টি খালি' },
  'spot.openingHours': { en: 'Opening hours', bn: 'খোলার সময়' },
  'spot.entryFee': { en: 'Entry fee', bn: 'প্রবেশ ফি' },
  'spot.freeEntry': { en: 'Free entry', bn: 'প্রবেশ ফ্রি' },
  'spot.emergencyHotline': { en: 'Emergency hotline', bn: 'জরুরি হটলাইন' },
  'spot.exploreBook': { en: 'Explore & book', bn: 'দেখুন ও বুক করুন' },
  'spot.freeNow': { en: 'free now', bn: 'এখন খালি' },
  'spot.activitiesAt': { en: 'Activities at {name}', bn: '{name}-এ অ্যাক্টিভিটি' },
  'spot.diningAt': { en: 'Dining at {name}', bn: '{name}-এ খাবার' },
  'spot.staysNear': { en: 'Stays near {name}', bn: '{name}-এর কাছে থাকার জায়গা' },
  'spot.seeAllActivities': {
    en: 'See all activities ({count}) →',
    bn: 'সব অ্যাক্টিভিটি দেখুন ({count}) →',
  },
  'spot.seeAllFood': { en: 'See all food ({count}) →', bn: 'সব খাবার দেখুন ({count}) →' },
  'spot.seeAllStays': {
    en: 'See all stays ({count}) →',
    bn: 'সব থাকার জায়গা দেখুন ({count}) →',
  },
  'spot.nothingToBook': {
    en: 'Nothing to book at this spot yet',
    bn: 'এই স্পটে এখনো বুক করার মতো কিছু নেই',
  },
  'spot.seeAcross': {
    en: 'See everything on offer across {name}.',
    bn: '{name} জুড়ে যা যা আছে দেখুন।',
  },
  'spot.exploreDestination': { en: 'Explore {name}', bn: '{name} ঘুরে দেখুন' },
  'spot.highlights': { en: 'Spot highlights', bn: 'স্পটের মূল তথ্য' },
  'spot.kind': { en: 'Type', bn: 'ধরন' },
  'spot.hours': { en: 'Hours', bn: 'সময়' },
  'spot.beachSunbeds': { en: 'Beach sunbeds', bn: 'সৈকতের সানবেড' },
  'spot.bedsFreeOf': { en: '{free} of {total} free', bn: '{total}টির মধ্যে {free}টি খালি' },
  'spot.bookSunbeds': { en: 'Book sunbeds now', bn: 'এখনই সানবেড বুক করুন' },
  'spot.openDirections': { en: 'Open directions', bn: 'দিকনির্দেশনা খুলুন' },
  'spot.reportLost': {
    en: 'Report lost item at this spot',
    bn: 'এই স্পটে হারানো জিনিসের রিপোর্ট করুন',
  },
  'spot.nextSpot': { en: 'Next spot', bn: 'পরের স্পট' },
  'spot.moreHere': { en: 'More about this spot', bn: 'এই স্পট সম্পর্কে আরও' },
  'spot.moreNearby': { en: 'Nearby', bn: 'আশেপাশে' },
  'spot.moreNearbyHint': {
    en: 'ATMs, pharmacies and facilities by distance',
    bn: 'দূরত্ব অনুযায়ী এটিএম, ফার্মেসি ও সুবিধা',
  },
  'spot.moreKnowHint': {
    en: 'Rules, safety, best time and getting there',
    bn: 'নিয়ম, নিরাপত্তা, সেরা সময় ও যাতায়াত',
  },
  'spot.moreHelp': { en: 'Need help?', bn: 'সহায়তা দরকার?' },
  'spot.moreHelpHint': {
    en: 'Desk, emergency numbers and lost and found',
    bn: 'ডেস্ক, জরুরি নম্বর ও হারানো-প্রাপ্তি',
  },

  /* Know before you go */
  'know.title': { en: 'Know before you go', bn: 'যাওয়ার আগে জেনে নিন' },
  'know.localTips': { en: 'Local tips', bn: 'স্থানীয় পরামর্শ' },
  'know.rules': { en: 'Spot rules', bn: 'স্পটের নিয়ম' },
  'know.operatorTips': { en: 'From the operator', bn: 'পরিচালকের পরামর্শ' },
  'know.safety': { en: 'Safety on the water and trails', bn: 'পানিতে ও পথে নিরাপত্তা' },
  'know.safety.1': {
    en: 'Swim only where lifeguards or flags mark a safe zone, and leave the water when a red flag is up.',
    bn: 'শুধু লাইফগার্ড বা পতাকা চিহ্নিত নিরাপদ এলাকায় সাঁতার কাটুন, লাল পতাকা উঠলে পানি থেকে উঠে আসুন।',
  },
  'know.safety.2': {
    en: 'Keep children within reach near water, hills and boat jetties.',
    bn: 'পানি, পাহাড় ও নৌকাঘাটের কাছে শিশুদের হাতের নাগালে রাখুন।',
  },
  'know.safety.3': {
    en: 'Wear a life jacket on every boat trip, and agree the fare before boarding.',
    bn: 'প্রতিটি নৌকাভ্রমণে লাইফ জ্যাকেট পরুন এবং ওঠার আগে ভাড়া ঠিক করে নিন।',
  },
  'know.transport': { en: 'Getting around', bn: 'চলাচল' },
  'know.transport.1': {
    en: 'Agree auto-rickshaw and CNG fares before the trip; prices are set by drivers, not by Coastline.',
    bn: 'অটোরিকশা ও সিএনজির ভাড়া যাত্রার আগে ঠিক করে নিন; ভাড়া চালকেরা ঠিক করেন, কোস্টলাইন নয়।',
  },
  'know.transport.2': {
    en: 'Booked rides and vehicles in Coastline show the agreed fare in Trips.',
    bn: 'কোস্টলাইনে বুক করা রাইড ও গাড়ির নির্ধারিত ভাড়া ট্রিপে দেখা যায়।',
  },
  'know.conditions': { en: 'Tides and weather', bn: 'জোয়ার-ভাটা ও আবহাওয়া' },
  'know.conditions.1': {
    en: 'Tides and monsoon weather change quickly. Check the local forecast and any alerts on this page before you set out.',
    bn: 'জোয়ার-ভাটা ও বর্ষার আবহাওয়া দ্রুত বদলায়। বের হওয়ার আগে স্থানীয় পূর্বাভাস ও এই পেজের সতর্কবার্তা দেখে নিন।',
  },
  'know.conditions.2': {
    en: 'Coastline does not measure tides or weather; alerts here are posted by the operator and desks.',
    bn: 'কোস্টলাইন জোয়ার-ভাটা বা আবহাওয়া মাপে না; এখানের সতর্কবার্তা পরিচালক ও ডেস্ক দিয়ে থাকে।',
  },
  'know.sunbedPolicy': { en: 'Sunbed booking policy', bn: 'সানবেড বুকিং নীতি' },
  'know.sunbedPolicy.advance': {
    en: 'Reserve up to {days} days ahead, 1 to {hours} hours per order.',
    bn: '{days} দিন আগে পর্যন্ত বুক করুন, প্রতি অর্ডারে ১ থেকে {hours} ঘণ্টা।',
  },
  'know.sunbedPolicy.cancel': {
    en: 'Cancel free up to {minutes} minutes before your start time.',
    bn: 'শুরুর {minutes} মিনিট আগে পর্যন্ত বিনা খরচে বাতিল করুন।',
  },
  'know.sunbedPolicy.ticket': {
    en: 'Your QR ticket appears in Trips for check-in with the attendant.',
    bn: 'অ্যাটেনডেন্টের কাছে চেক-ইনের জন্য আপনার কিউআর টিকিট ট্রিপে দেখা যাবে।',
  },
  'know.source': {
    en: 'Guidance is general visitor advice from Coastline and the operator. It is not an official notice.',
    bn: 'এই নির্দেশনা কোস্টলাইন ও পরিচালকের সাধারণ পরামর্শ। এটি কোনো সরকারি বিজ্ঞপ্তি নয়।',
  },

  /* Alerts */
  'alert.INFO': { en: 'Notice', bn: 'বিজ্ঞপ্তি' },
  'alert.CAUTION': { en: 'Caution', bn: 'সতর্কতা' },
  'alert.DANGER': { en: 'Warning', bn: 'বিপদ সংকেত' },
  'alert.active': { en: 'Active alerts', bn: 'চলমান সতর্কবার্তা' },

  /* Help */
  'help.title': { en: 'Help centre & safety', bn: 'সহায়তা কেন্দ্র ও নিরাপত্তা' },
  'help.subtitle': {
    en: 'Emergency numbers, booking policies, refunds and FAQs',
    bn: 'জরুরি নম্বর, বুকিং নীতি, রিফান্ড ও সাধারণ প্রশ্ন',
  },
  'help.sheetTitle': { en: 'How can we help?', bn: 'কীভাবে সাহায্য করতে পারি?' },
  'help.needHelp': { en: 'Need help?', bn: 'সাহায্য দরকার?' },
  'help.helpSafety': { en: 'Help & safety', bn: 'সহায়তা ও নিরাপত্তা' },
  'help.hotlines': { en: 'Emergency hotlines', bn: 'জরুরি হটলাইন' },
  'help.hotlinesBody': {
    en: '999 national emergency service',
    bn: '৯৯৯ জাতীয় জরুরি সেবা',
  },
  'help.call999': { en: 'Call 999', bn: '৯৯৯-এ কল করুন' },
  'help.emergency': { en: 'Emergency', bn: 'জরুরি' },
  'help.emergencyBody': { en: 'Numbers and what to do', bn: 'নম্বর ও করণীয়' },
  'help.emergencyMenuBody': { en: 'Call 999, nearest hospital', bn: '৯৯৯-এ কল, নিকটতম হাসপাতাল' },
  'help.lostFound': { en: 'Lost and found', bn: 'হারানো ও প্রাপ্তি' },
  'help.lostFoundBody': { en: 'Report or find an item', bn: 'জিনিসের রিপোর্ট করুন বা খুঁজুন' },
  'help.lostFoundMenu': {
    en: 'Lost something or found something',
    bn: 'কিছু হারিয়েছেন বা পেয়েছেন',
  },
  'help.lostFoundMenuBody': {
    en: 'Report an item or check the board',
    bn: 'জিনিসের রিপোর্ট করুন বা বোর্ড দেখুন',
  },
  'help.report': { en: 'Report a problem', bn: 'সমস্যার কথা জানান' },
  'help.reportBody': {
    en: 'Overcharging, safety, a listing',
    bn: 'অতিরিক্ত দাম, নিরাপত্তা, লিস্টিং',
  },
  'help.complaints': { en: 'My complaints', bn: 'আমার অভিযোগ' },
  'help.centre': { en: 'Help centre', bn: 'সহায়তা কেন্দ্র' },
  'help.centreBody': { en: 'Bookings, payments, cancellations', bn: 'বুকিং, পেমেন্ট, বাতিল' },
  'help.faq': { en: 'Frequently asked questions', bn: 'সাধারণ প্রশ্নোত্তর' },
  'help.faq.ticket.q': { en: 'Where is my ticket?', bn: 'আমার টিকিট কোথায়?' },
  'help.faq.ticket.a': {
    en: 'Every booking has a ticket in Trips. Open it and show the QR code, or tell staff the code under it.',
    bn: 'প্রতিটি বুকিংয়ের টিকিট ট্রিপে থাকে। এটি খুলে কিউআর কোড দেখান, অথবা নিচের কোডটি কর্মীকে বলুন।',
  },
  'help.faq.cancel.q': { en: 'How do I cancel?', bn: 'কীভাবে বাতিল করব?' },
  'help.faq.cancel.a': {
    en: 'Open the booking in Trips and choose Cancel. Sunbeds, rooms and tables cancel free until {minutes} minutes before the start; food orders until the kitchen starts preparing. Refunds go back to the original payment.',
    bn: 'ট্রিপে বুকিংটি খুলে বাতিল বেছে নিন। সানবেড, রুম ও টেবিল শুরুর {minutes} মিনিট আগে পর্যন্ত বিনা খরচে বাতিল করা যায়; খাবারের অর্ডার রান্না শুরুর আগ পর্যন্ত। রিফান্ড মূল পেমেন্টে ফেরত যায়।',
  },
  'help.faq.prices.q': { en: 'Who sets the prices?', bn: 'দাম কে ঠিক করে?' },
  'help.faq.prices.a': {
    en: 'Each provider sets its own prices. Coastline is an independent platform and earns a commission from the provider on bookings; prices are not official tariffs.',
    bn: 'প্রত্যেক সেবাদাতা নিজের দাম ঠিক করেন। কোস্টলাইন একটি স্বাধীন প্ল্যাটফর্ম এবং বুকিং থেকে সেবাদাতার কাছ থেকে কমিশন পায়; এই দাম কোনো সরকারি দর নয়।',
  },
  'help.faq.payment.q': { en: 'Is my payment real?', bn: 'আমার পেমেন্ট কি আসল?' },
  'help.faq.payment.a': {
    en: 'Payments currently run through a sandbox gateway. Every payment and refund is recorded with its provider shown on the receipt, and no money moves.',
    bn: 'পেমেন্ট এখন একটি স্যান্ডবক্স গেটওয়েতে চলে। প্রতিটি পেমেন্ট ও রিফান্ড রসিদে প্রদানকারীসহ লেখা থাকে, কোনো টাকা লেনদেন হয় না।',
  },
  'help.faq.times.q': { en: 'What times are shown?', bn: 'কোন সময় দেখানো হয়?' },
  'help.faq.times.a': {
    en: 'All dates and times are Bangladesh time.',
    bn: 'সব তারিখ ও সময় বাংলাদেশ সময়ে দেখানো হয়।',
  },

  /* Emergency */
  'emergency.title': { en: 'Emergency', bn: 'জরুরি' },
  'emergency.national': { en: 'National emergency service', bn: 'জাতীয় জরুরি সেবা' },
  'emergency.noDispatch': {
    en: 'These are public numbers. Coastline is a booking platform: it does not dispatch police, ambulance or rescue.',
    bn: 'এগুলো সবার জন্য উন্মুক্ত জনসেবা নম্বর। কোস্টলাইন একটি বুকিং প্ল্যাটফর্ম: এটি পুলিশ, অ্যাম্বুলেন্স বা উদ্ধারকারী পাঠায় না।',
  },
  'emergency.whenYouCall': { en: 'When you call', bn: 'কল করার সময়' },
  'emergency.whenYouCallBody': {
    en: 'Say where you are: the destination, the spot name and a landmark you can see. Spot names are on every page in Coastline.',
    bn: 'আপনি কোথায় আছেন বলুন: গন্তব্য, স্পটের নাম এবং চোখে পড়া কোনো চিহ্ন। কোস্টলাইনের প্রতিটি পেজে স্পটের নাম আছে।',
  },
  'emergency.nearby': {
    en: 'Hospitals and first aid nearby',
    bn: 'কাছের হাসপাতাল ও প্রাথমিক চিকিৎসা',
  },
  'emergency.nearbyEmpty': { en: 'Not listed yet', bn: 'এখনো তালিকাভুক্ত নয়' },
  'emergency.nearbyEmptyBody': {
    en: 'Local hospitals, first aid and lifeguard posts will be listed here per destination. Call the numbers above if you need help now.',
    bn: 'প্রতিটি গন্তব্যের হাসপাতাল, প্রাথমিক চিকিৎসা ও লাইফগার্ড পোস্ট এখানে তালিকাভুক্ত হবে। এখনই সাহায্য দরকার হলে ওপরের নম্বরে কল করুন।',
  },
  'emergency.source': {
    en: 'Numbers are entered by the operator for each destination; 999 is the national emergency service.',
    bn: 'প্রতিটি গন্তব্যের নম্বর পরিচালক যুক্ত করেন; ৯৯৯ হলো জাতীয় জরুরি সেবা।',
  },
  'emergency.alerts': { en: 'Alerts now', bn: 'এখনকার সতর্কবার্তা' },

  /* Search and nearby */
  'search.title': { en: 'Search', bn: 'অনুসন্ধান' },
  'search.placeholder': {
    en: 'Search spots, stays, food…',
    bn: 'স্পট, থাকার জায়গা, খাবার খুঁজুন…',
  },
  'search.noResults': { en: 'No matches', bn: 'কিছু মেলেনি' },
  'search.noResultsBody': {
    en: 'Try a different word or a nearby spot.',
    bn: 'অন্য শব্দ বা কাছের কোনো স্পট দিয়ে চেষ্টা করুন।',
  },
  'search.results': { en: '{count} results', bn: '{count}টি ফলাফল' },
  'search.offline': {
    en: "Search could not reach Coastline's booking service. Try again in a moment.",
    bn: 'অনুসন্ধান কোস্টলাইনের বুকিং সেবায় পৌঁছাতে পারেনি। একটু পরে আবার চেষ্টা করুন।',
  },
  'search.discover': {
    en: 'Discover destinations, stays & experiences',
    bn: 'গন্তব্য, থাকার জায়গা ও অভিজ্ঞতা খুঁজুন',
  },
  'search.discoverBody': {
    en: 'Search across Bangladesh — find hotels, dining venues, sunbeds, boats, tours, and scenic spots.',
    bn: 'বাংলাদেশজুড়ে খুঁজুন — হোটেল, রেস্তোরাঁ, সানবেড, নৌকা, ট্যুর ও দর্শনীয় স্পট।',
  },
  'search.popular': { en: 'Popular searches', bn: 'জনপ্রিয় অনুসন্ধান' },
  'search.noResultsFor': { en: 'No results for “{query}”', bn: '“{query}”-এর কোনো ফলাফল নেই' },
  'search.noResultsHint': {
    en: 'Check the spelling or try a destination, spot, or service such as stay, food, or boat.',
    bn: 'বানান দেখুন, অথবা কোনো গন্তব্য, স্পট বা সেবা (যেমন থাকা, খাবার, নৌকা) দিয়ে চেষ্টা করুন।',
  },
  'search.exploreInstead': { en: 'Explore instead', bn: 'বরং ঘুরে দেখুন' },
  'search.found': {
    en: 'Found {count} matches for “{query}”',
    bn: '“{query}”-এর জন্য {count}টি ফলাফল পাওয়া গেছে',
  },
  'search.foundOne': {
    en: 'Found 1 match for “{query}”',
    bn: '“{query}”-এর জন্য ১টি ফলাফল পাওয়া গেছে',
  },
  'search.destinations': { en: 'Destinations', bn: 'গন্তব্য' },
  'search.spots': { en: 'Spots', bn: 'স্পট' },
  'search.listings': { en: 'Listings & services', bn: 'লিস্টিং ও সেবা' },
  'search.providers': { en: 'Providers', bn: 'সেবাদাতা' },
  'search.provider': { en: 'Provider', bn: 'সেবাদাতা' },
  'nearby.title': { en: 'Nearby', bn: 'কাছাকাছি' },

  /* Listing, checkout, trips, saved */
  'listing.from': { en: 'From {price}', bn: '{price} থেকে' },
  'listing.bookNow': { en: 'Book now', bn: 'এখনই বুক করুন' },
  'checkout.title': { en: 'Checkout', bn: 'চেকআউট' },
  'checkout.total': { en: 'Total', bn: 'মোট' },
  'checkout.pay': { en: 'Pay {amount}', bn: '{amount} পরিশোধ করুন' },
  'checkout.sandbox': {
    en: 'Sandbox payment: no money moves.',
    bn: 'স্যান্ডবক্স পেমেন্ট: কোনো টাকা লেনদেন হয় না।',
  },
  'trips.title': { en: 'Trips', bn: 'ট্রিপ' },
  'trips.subtitle': {
    en: 'Your tickets, bookings and reports',
    bn: 'আপনার টিকিট, বুকিং ও রিপোর্ট',
  },
  'trips.pageTitle': { en: 'My trips & bookings', bn: 'আমার ট্রিপ ও বুকিং' },
  'trips.pageSubtitle': {
    en: 'Live tickets, reservations and past journeys',
    bn: 'চলমান টিকিট, রিজার্ভেশন ও আগের ভ্রমণ',
  },
  'trips.tabs': { en: 'Trip types', bn: 'ট্রিপের ধরন' },
  'trips.upcoming': { en: 'Upcoming', bn: 'আসন্ন' },
  'trips.past': { en: 'Past', bn: 'আগের' },
  'trips.plans': { en: 'Plans', bn: 'পরিকল্পনা' },
  'trips.requests': { en: 'Requests', bn: 'অনুরোধ' },
  'trips.reports': { en: 'Reports', bn: 'রিপোর্ট' },
  'trips.failed': { en: 'Some bookings did not load', bn: 'কিছু বুকিং লোড হয়নি' },
  'trips.failedBody': {
    en: 'Refresh the page to try again.',
    bn: 'আবার চেষ্টা করতে পেজটি রিফ্রেশ করুন।',
  },
  'trips.empty': { en: 'No upcoming trips', bn: 'কোনো আসন্ন ট্রিপ নেই' },
  'trips.emptyBody': {
    en: 'Bookings you make appear here with their tickets.',
    bn: 'আপনার করা বুকিং টিকিটসহ এখানে দেখা যাবে।',
  },
  'trips.emptyAction': { en: 'Explore what to book', bn: 'কী বুক করবেন দেখুন' },
  'trips.pastEmpty': { en: 'No past trips yet', bn: 'এখনো আগের কোনো ট্রিপ নেই' },
  'trips.pastEmptyBody': {
    en: 'Completed and cancelled bookings move here.',
    bn: 'সম্পন্ন ও বাতিল বুকিং এখানে চলে আসে।',
  },
  'trips.requestsEmpty': { en: 'No requests', bn: 'কোনো অনুরোধ নেই' },
  'trips.requestsEmptyBody': {
    en: 'Photographer and ride requests you post appear here, with the bids you receive.',
    bn: 'আপনার পোস্ট করা ফটোগ্রাফার ও রাইডের অনুরোধ, পাওয়া বিডসহ, এখানে দেখা যাবে।',
  },
  'trips.request.photo': { en: 'Photographer', bn: 'ফটোগ্রাফার' },
  'trips.request.ride': { en: 'Ride', bn: 'রাইড' },
  'trips.request.status.OPEN': { en: 'Open', bn: 'চালু' },
  'trips.request.status.CLOSED': { en: 'Closed', bn: 'বন্ধ' },
  'trips.request.status.ACCEPTED': { en: 'Accepted', bn: 'গৃহীত' },
  'trips.request.status.CANCELLED': { en: 'Cancelled', bn: 'বাতিল' },
  'trips.request.status.EXPIRED': { en: 'Expired', bn: 'মেয়াদ শেষ' },
  'trips.request.bidsClose': { en: 'Bids close {when}', bn: 'বিড শেষ হবে {when}' },
  'trips.request.bidOne': { en: '{count} bid', bn: '{count}টি বিড' },
  'trips.request.bidMany': { en: '{count} bids', bn: '{count}টি বিড' },
  'trips.request.failedPhoto': {
    en: 'Photographer requests did not load',
    bn: 'ফটোগ্রাফার অনুরোধ লোড হয়নি',
  },
  'trips.request.failedRide': {
    en: 'Ride requests did not load',
    bn: 'রাইড অনুরোধ লোড হয়নি',
  },
  'trips.signIn': {
    en: 'Choose a demo account to see your trips.',
    bn: 'আপনার ট্রিপ দেখতে একটি ডেমো অ্যাকাউন্ট বেছে নিন।',
  },
  'saved.title': { en: 'Saved', bn: 'সংরক্ষিত' },
  'saved.empty': { en: 'Nothing saved yet', bn: 'এখনো কিছু সংরক্ষণ করা হয়নি' },

  /* Lost and found, complaints */
  'lostFound.lost': { en: 'I lost something', bn: 'আমি কিছু হারিয়েছি' },
  'lostFound.found': { en: 'I found something', bn: 'আমি কিছু পেয়েছি' },
  'lostFound.board': { en: 'Found items board', bn: 'পাওয়া জিনিসের বোর্ড' },
  'complaints.title': { en: 'Complaints', bn: 'অভিযোগ' },
  'complaints.new': { en: 'Report a problem', bn: 'সমস্যার কথা জানান' },
} as const satisfies Record<string, Entry>;

export type MessageKey = keyof typeof MESSAGES;
export type MessageVars = Record<string, string | number>;

/**
 * Look up a catalogue message and fill `{name}` placeholders. Numbers are written with Bangla
 * digits when Bangla is active; strings are inserted as given.
 */
export function translate(lang: Language, key: MessageKey, vars?: MessageVars): string {
  const template: string = MESSAGES[key][lang];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = vars[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? localizeDigits(String(value), lang) : value;
  });
}

/** Anything with an English name/title/label and an optional Bangla one. */
export type Localizable =
  | { name: string; nameBn?: string | null }
  | { title: string; titleBn?: string | null }
  | { label: string; labelBn?: string | null };

/**
 * The Bangla name (`nameBn`, `titleBn` or `labelBn`) when Bangla is active and one is entered,
 * otherwise the English one.
 */
export function localizedName(item: Localizable, lang: Language): string {
  const record = item as Record<string, string | null | undefined>;
  const base = 'name' in item ? 'name' : 'title' in item ? 'title' : 'label';
  const english = record[base] ?? '';
  if (lang !== 'bn') return english;
  const bangla = record[`${base}Bn`]?.trim();
  return bangla ? bangla : english;
}

const LISTING_TYPE_NAMES: Record<ListingType, Entry> = {
  STAY: { en: 'Stay', bn: 'থাকার জায়গা' },
  DINING: { en: 'Dining', bn: 'খাবার' },
  SUNBED: { en: 'Sunbed', bn: 'সানবেড' },
  RIDE: { en: 'Ride', bn: 'রাইড' },
  BOAT: { en: 'Boat', bn: 'নৌকা' },
  TOUR: { en: 'Tour', bn: 'ট্যুর' },
  ACTIVITY: { en: 'Activity', bn: 'অ্যাক্টিভিটি' },
  TICKET: { en: 'Ticket', bn: 'টিকিট' },
  PHOTOGRAPHER: { en: 'Photographer', bn: 'ফটোগ্রাফার' },
  GUIDE: { en: 'Guide', bn: 'গাইড' },
  SHOPPING: { en: 'Shopping', bn: 'কেনাকাটা' },
  FACILITY: { en: 'Facility', bn: 'সুবিধা' },
};

/** Singular name of a listing type ("Boat" · "নৌকা"). */
export function listingTypeLabel(type: ListingType, lang: Language): string {
  return LISTING_TYPE_NAMES[type]?.[lang] ?? type;
}
