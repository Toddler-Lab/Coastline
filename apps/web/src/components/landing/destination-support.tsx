'use client';

import React from 'react';
import Link from 'next/link';
import {
  Bus,
  Car,
  Compass,
  MapPin,
  PackageSearch,
  Phone,
  Plane,
  ShieldCheck,
  Ship,
  Train,
} from '@/components/ui/icons';
import type { DestinationDetailDto } from '@coastline/api-contracts';
import type { DroneDestination } from '@/lib/scenic-places-data';

export interface DestinationSupportProps {
  destination: DestinationDetailDto;
  nextDest: DroneDestination;
  lang: 'en' | 'bn';
  section?: 'know' | 'help';
}

interface GuideItem {
  icon: typeof Car;
  iconClass: string;
  titleEn: string;
  titleBn: string;
  bodyEn: string;
  bodyBn: string;
}

function getDestinationGuides(slug: string, name: string, nameBn?: string | null): GuideItem[] {
  if (slug === 'coxs-bazar' || slug === 'coxs') {
    return [
      {
        icon: Car,
        iconClass: 'text-success bg-success/15',
        titleEn: 'Town Auto-Rickshaw (TomTom)',
        titleBn: 'টমটম (ইজিবাইক)',
        bodyEn:
          'Battery-operated TomToms are the primary hop-on transit between Laboni, Sugandha, and Kolatoli. Shared rides cost Tk 20–40 per passenger.',
        bodyBn:
          'লাবণী, সুগন্ধা ও কলাতলীর মধ্যে যাতায়াতের সবচেয়ে সহজ মাধ্যম ব্যাটারিচালিত টমটম। প্রধান সড়কে শেয়ার্ড ভাড়া প্রতিজন ২০ থেকে ৪০ টাকা।',
      },
      {
        icon: Bus,
        iconClass: 'text-info bg-info/15',
        titleEn: 'Chander Gari (Marine Drive)',
        titleBn: 'চান্দের গাড়ি (মেরিন ড্রাইভ)',
        bodyEn:
          'Open-roof 4x4s for scenic day-trips along the 80 km Marine Drive down to Himchari and Inani. Always agree on round-trip waiting times upfront.',
        bodyBn:
          'মেরিন ড্রাইভ ধরে হিমছড়ি ও ইনানী সমুদ্রসৈকত দর্শনে খোলা জিপ বা চান্দের গাড়ি আদর্শ। যাত্রার শুরুতেই রাউন্ড-ট্রিপ ও অপেক্ষার সময় ঠিক করে নিন।',
      },
      {
        icon: Plane,
        iconClass: 'text-primary bg-primary-soft',
        titleEn: 'Airport & Terminal Arrival',
        titleBn: 'বিমানবন্দর ও বাস টার্মিনাল',
        bodyEn:
          'Cox’s Bazar Airport (CXB) and Kolatoli Central Bus Station sit 10–15 minutes from the main beachfront hotel zone.',
        bodyBn:
          'কক্সবাজার বিমানবন্দর (CXB) ও কলাতলী কেন্দ্রীয় বাস টার্মিনাল থেকে প্রধান হোটেল এলাকা মাত্র ১০-১৫ মিনিটের ড্রাইভ।',
      },
      {
        icon: ShieldCheck,
        iconClass: 'text-warn bg-warn/15',
        titleEn: 'Beach Safety Rules',
        titleBn: 'সৈকত নিরাপত্তা প্রোটোকল',
        bodyEn:
          'Always swim within lifeguard-marked flag boundaries. Never swim past safety buoys or enter deep water after sunset.',
        bodyBn:
          'সর্বদা লাইফগার্ড চিহ্নিত সীমানার ভেতর সাঁতার কাটুন। লাল পতাকা উড়লে সমুদ্রে নামা থেকে বিরত থাকুন।',
      },
    ];
  }

  if (slug === 'sylhet') {
    return [
      {
        icon: Car,
        iconClass: 'text-success bg-success/15',
        titleEn: 'CNG & Reserve Cars',
        titleBn: 'সিএনজি ও রিজার্ভ গাড়ি',
        bodyEn:
          'CNGs and sedans from Amberkhana or Zindabazar reach Ratargul (45 min) and Jaflong (90 min). Agree on waiting hours before departing.',
        bodyBn:
          'আম্বরখানা বা জিন্দাবাজার থেকে সিএনজি বা গাড়িতে রাতারগুল (৪৫ মিনিট) ও জাফলং (৯০ মিনিট) যাওয়া যায়। যাত্রার আগেই অপেক্ষার সময় ঠিক করুন।',
      },
      {
        icon: Ship,
        iconClass: 'text-info bg-info/15',
        titleEn: 'Swamp & Stone-River Boats',
        titleBn: 'জলাবন ও নদীর নৌকা',
        bodyEn:
          'Wooden dinghies operate from Ratargul Motorghat and Bichanakandi ghats. Stick to posted boat rates and wear provided life vests.',
        bodyBn:
          'রাতারগুল মোটরঘাট ও বিছানাকান্দি ঘাট থেকে ছোট কাঠের নৌকা চলাচল করে। নির্ধারিত ভাড়া জেনে নিন এবং লাইফ জ্যাকেট ব্যবহার করুন।',
      },
      {
        icon: Train,
        iconClass: 'text-primary bg-primary-soft',
        titleEn: 'Airport, Rail & Bus Arrival',
        titleBn: 'বিমানবন্দর, রেল ও বাস স্টেশন',
        bodyEn:
          'Osmani International Airport (ZYL), Sylhet Railway Station, and Kadamtali Bus Terminal connect directly to Dhaka and Chattogram.',
        bodyBn:
          'ওসমানী আন্তর্জাতিক বিমানবন্দর (ZYL), সিলেট রেলওয়ে স্টেশন ও কদমতলী বাস টার্মিনাল ঢাকা ও চট্টগ্রামের সাথে সরাসরি যুক্ত।',
      },
      {
        icon: ShieldCheck,
        iconClass: 'text-warn bg-warn/15',
        titleEn: 'River & Monsoon Safety',
        titleBn: 'নদী ও বর্ষা নিরাপত্তা',
        bodyEn:
          'Hill river currents rise fast after heavy rain. Follow border markers at Jaflong & Bichanakandi and keep swamp forest noise low.',
        bodyBn:
          'বৃষ্টির পর পাহাড়ি নদীর স্রোত দ্রুত বাড়ে। জাফলং ও বিছানাকান্দিতে সীমান্ত চিহ্ন মেনে চলুন এবং রাতারগুলে নীরবতা বজায় রাখুন।',
      },
    ];
  }

  if (slug === 'rangamati') {
    return [
      {
        icon: Ship,
        iconClass: 'text-info bg-info/15',
        titleEn: 'Kaptai Lake Engine Boats',
        titleBn: 'কাপ্তাই হ্রদের ইঞ্জিন বোট',
        bodyEn:
          'Reserve boats at Reserve Bazar or Tabalchhari ghat for Shuvolong falls and lake islands. Confirm life jackets on board before departure.',
        bodyBn:
          'রিজার্ভ বাজার বা তবলছড়ি ঘাট থেকে শুভলং ও দ্বীপের উদ্দেশ্যে বোট ভাড়া করা যায়। যাত্রার আগে নৌকায় লাইফ জ্যাকেট আছে কিনা দেখে নিন।',
      },
      {
        icon: Bus,
        iconClass: 'text-success bg-success/15',
        titleEn: 'Sajek Jeep Convoy',
        titleBn: 'সাজেক জিপ ও কনভয়',
        bodyEn:
          'Chander Gari jeeps to Sajek Valley depart via Baghaihat in scheduled morning and afternoon convoys. Arrive 30 minutes before escort time.',
        bodyBn:
          'বাঘাইহাট হয়ে সাজেক ভ্যালি যাওয়ার চান্দের গাড়ি নির্ধারিত সকাল ও বিকেলের এসকর্টে ছাড়ে। কমপক্ষে ৩০ মিনিট আগে ঘাটে পৌঁছান।',
      },
      {
        icon: Car,
        iconClass: 'text-primary bg-primary-soft',
        titleEn: 'Town Auto-Rickshaws',
        titleBn: 'শহরের অটোরিকশা',
        bodyEn:
          'CNGs link Reserve Bazar, Hanging Bridge, and Rajban Vihara in 10–20 minutes along winding lakeside roads.',
        bodyBn:
          'হ্রদ-ঘেঁষা পাহাড়ি সড়কে রিজার্ভ বাজার, ঝুলন্ত সেতু ও রাজবন বিহারের মধ্যে সিএনজি সহজেই পাওয়া যায়।',
      },
      {
        icon: ShieldCheck,
        iconClass: 'text-warn bg-warn/15',
        titleEn: 'Hill & Temple Etiquette',
        titleBn: 'পাহাড় ও বিহার নির্দেশিকা',
        bodyEn:
          'Dress modestly at Rajban Vihara and remove footwear in temple pavilions. Avoid hill road travel after dusk.',
        bodyBn:
          'রাজবন বিহারে শালীন পোশাক পরিধান করুন এবং জুতা বাইরে রাখুন। সন্ধ্যার পর পাহাড়ি সড়কে ভ্রমণ এড়িয়ে চলুন।',
      },
    ];
  }

  return [
    {
      icon: Compass,
      iconClass: 'text-primary bg-primary-soft',
      titleEn: `Getting Around ${name}`,
      titleBn: `${nameBn || name}-এ চলাচল`,
      bodyEn: `Local auto-rickshaws, shared jeeps, and boat ghats connect the main spots across ${name}. Agree on round-trip fares before starting.`,
      bodyBn: `${nameBn || name}-এর প্রধান স্পটগুলোতে স্থানীয় অটোরিকশা, জিপ ও নৌঘাট থেকে সহজে যাতায়াত করা যায়।`,
    },
    {
      icon: ShieldCheck,
      iconClass: 'text-warn bg-warn/15',
      titleEn: 'Local Safety Guidelines',
      titleBn: 'নিরাপত্তা নির্দেশিকা',
      bodyEn:
        'Follow posted spot hours, stay inside marked safety boundaries near water or steep trails, and carry offline ticket references.',
      bodyBn:
        'প্রতিটি স্পটের নির্ধারিত সময় ও নিরাপত্তা চিহ্ন মেনে চলুন এবং অফলাইন টিকিট সংরক্ষণ করুন।',
    },
  ];
}

export function DestinationSupport({
  destination,
  nextDest,
  lang,
  section,
}: DestinationSupportProps) {
  const guides = getDestinationGuides(destination.slug, destination.name, destination.nameBn);
  const emergencyList = destination.emergencyContacts ?? [];
  const primaryContact =
    emergencyList.find((c) => c.kind !== 'NATIONAL') ?? emergencyList[0] ?? null;
  const isCoastal = destination.slug === 'coxs-bazar' || destination.slug === 'coxs';

  return (
    <>
      {section !== 'help' && (
        <section className="dl-sec" id="transit">
          <div className="dl-wrap">
            <div>
              <div className="dl-eyebrow" style={{ color: 'var(--accent)' }}>
                {lang === 'bn' ? 'ভ্রমণ সহায়িকা ও যাতায়াত' : "Traveler's Field Guide"}
              </div>
              <h2 className="dl-h2" style={{ marginBottom: '6px' }}>
                {lang === 'bn'
                  ? `${destination.nameBn || destination.name}-এ সহজে`
                  : 'Getting around'}{' '}
                <span className="serif" style={{ color: 'var(--accent)' }}>
                  {lang === 'bn' ? 'চলাচল করুন।' : `${destination.name}.`}
                </span>
              </h2>
              <p className="text-sm text-muted">
                {lang === 'bn'
                  ? 'স্থানীয় যাতায়াত, সঠিক বাহন ও নিরাপত্তার অপরিহার্য তথ্য।'
                  : `Essential transit options, local fare guidance, and safety advice for ${destination.name}.`}
              </p>
            </div>

            <div className="dl-guide-grid">
              {guides.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.titleEn} className="dl-guide-card">
                    <div className={`dl-guide-icon ${item.iconClass}`}>
                      <Icon className="size-6" />
                    </div>
                    <h4>{lang === 'bn' ? item.titleBn : item.titleEn}</h4>
                    <p>{lang === 'bn' ? item.bodyBn : item.bodyEn}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {section !== 'know' && (
        <section className="dl-sec border-t border-[var(--glass-edge)]" id="dhelp">
          <div className="dl-wrap">
            <div>
              <div className="dl-eyebrow" style={{ color: 'var(--accent)' }}>
                {lang === 'bn'
                  ? `${destination.nameBn || destination.name}-এ সরাসরি সহায়তা`
                  : `Assistance in ${destination.name}`}
              </div>
              <h2 className="dl-h2">
                {lang === 'bn' ? 'নিরাপদ ভ্রমণ' : 'Safe trips'}{' '}
                <span className="serif" style={{ color: 'var(--accent)' }}>
                  {lang === 'bn' ? 'শুরু হোক এখান থেকেই।' : 'start with real support.'}
                </span>
              </h2>
              <p className="text-sm text-muted">
                {lang === 'bn'
                  ? 'যেকোনো সমস্যা, অভিযোগ বা হারানো জিনিসের জন্য কোস্টলাইন ডেস্ক ও জরুরি নম্বরসমূহ প্রস্তুত।'
                  : 'On-ground assistance, spot desks, and public emergency helplines for peace of mind.'}
              </p>
            </div>

            <div className="dl-help-grid mt-6">
              <div className="dl-help-card" style={{ borderColor: 'rgba(56, 214, 199, 0.35)' }}>
                <div className="flex items-center gap-2 text-primary mb-2">
                  <MapPin className="size-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {lang === 'bn' ? 'অন-গ্রাউন্ড ডেস্ক' : 'On-Ground Desk'}
                  </span>
                </div>
                <b style={{ fontSize: '20px' }}>
                  {isCoastal
                    ? lang === 'bn'
                      ? 'কোস্টলাইন বিচ ডেস্ক'
                      : 'Coastline Beach Desks'
                    : lang === 'bn'
                      ? `${destination.nameBn || destination.name} স্পট ডেস্ক`
                      : `${destination.name} Spot Desk`}
                </b>
                <p>
                  {isCoastal
                    ? lang === 'bn'
                      ? 'সুগন্ধা পয়েন্ট ও লাবণী বিচ প্রবেশমুখে আমাদের ডেস্ক কর্মী রয়েছে। টিকিট যাচাই ও তাৎক্ষণিক তথ্যের জন্য যোগাযোগ করুন।'
                      : 'Staffed kiosks at Sugandha Point and Laboni Pavilion for ticket verification, complaints, and on-spot help.'
                    : lang === 'bn'
                      ? `${destination.nameBn || destination.name}-এর প্রধান স্পটগুলোতে কোস্টলাইন ডেস্ক কর্মীরা টিকিট যাচাই ও সহায়তার জন্য প্রস্তুত।`
                      : `Spot staff in ${destination.name} handle ticket checks, lost-and-found handovers, and visitor reports.`}
                </p>
              </div>

              {primaryContact ? (
                <a
                  href={`tel:${primaryContact.phone.replace(/[^0-9+]/g, '')}`}
                  className="dl-help-card em"
                  style={{ textDecoration: 'none' }}
                >
                  <div className="flex items-center gap-2 text-danger mb-2">
                    <Phone className="size-5" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {lang === 'bn'
                        ? primaryContact.labelBn || primaryContact.label
                        : primaryContact.label}
                    </span>
                  </div>
                  <div className="big text-danger" style={{ fontSize: 'clamp(28px, 3vw, 40px)' }}>
                    {primaryContact.phone}
                  </div>
                  <b>
                    {lang === 'bn'
                      ? primaryContact.labelBn ||
                        `${destination.nameBn || destination.name} সহায়তা`
                      : `${destination.name} Helpline`}
                  </b>
                  <p>
                    {lang === 'bn'
                      ? 'জরুরি প্রয়োজনে বা নিরাপত্তাজনিত সমস্যায় সরাসরি কল করুন।'
                      : 'Public local helpline for on-spot safety and visitor assistance.'}
                  </p>
                </a>
              ) : null}

              <a href="tel:999" className="dl-help-card" style={{ textDecoration: 'none' }}>
                <div className="flex items-center gap-2 text-muted mb-2">
                  <Phone className="size-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {lang === 'bn' ? 'জাতীয় জরুরি সেবা' : 'National Emergency'}
                  </span>
                </div>
                <div className="big">999</div>
                <b>
                  {lang === 'bn'
                    ? 'পুলিশ · ফায়ার সার্ভিস · অ্যাম্বুলেন্স'
                    : 'Police · Fire · Ambulance'}
                </b>
                <p>
                  {lang === 'bn'
                    ? 'কোস্টলাইন কেবল জরুরি নম্বর প্রদর্শন করে; এটি উদ্ধারকারী দল পাঠায় না।'
                    : 'Coastline displays public emergency helplines; it does not dispatch emergency services.'}
                </p>
              </a>

              <Link
                href="/help/lost-found"
                className="dl-help-card"
                style={{ textDecoration: 'none' }}
              >
                <div className="flex items-center gap-2 text-primary mb-2">
                  <PackageSearch className="size-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {lang === 'bn' ? 'হারানো জিনিস' : 'Lost & Found'}
                  </span>
                </div>
                <b style={{ fontSize: '20px' }}>
                  {lang === 'bn' ? 'কিছু হারিয়েছেন বা পেয়েছেন?' : 'Lost or found something?'}
                </b>
                <p>
                  {lang === 'bn'
                    ? `${destination.nameBn || destination.name}-এ পাওয়া যেকোনো আইটেম ডেস্ক কর্মীরা লগ করে রাখেন। আপনার দাবিকৃত জিনিসের সাথে মেলাতে রিপোর্ট করুন।`
                    : `Items turned in across ${destination.name} desks are logged for review. File a quick report to check matches.`}
                </p>
              </Link>
            </div>
          </div>
        </section>
      )}

      <section style={{ padding: '0 0 clamp(60px, 8vw, 110px)' }}>
        <div className="dl-wrap">
          <Link
            className="dl-next"
            href={`/d/${nextDest.id}`}
            data-fly
            data-flyimg={`/media/places/${nextDest.hero}.webp`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/media/places/${nextDest.hero}.webp`} alt="" loading="lazy" />
            <div>
              <small>
                {lang === 'bn' ? 'পরবর্তী গন্তব্য দেখুন' : 'Explore neighboring destination'}
              </small>
              <h3>{lang === 'bn' ? `${nextDest.bn} →` : `${nextDest.name} →`}</h3>
              <p className="dl-bn" style={{ fontSize: '22px', margin: '8px 0 0' }}>
                {lang === 'bn' ? nextDest.name : nextDest.bn}
              </p>
            </div>
          </Link>
        </div>
      </section>
    </>
  );
}
