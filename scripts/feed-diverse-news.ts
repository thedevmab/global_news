import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import {
  ArticleStatus,
  ContentLanguage,
  HomepageSlotType,
  PrismaClient,
} from "@prisma/client";
import { getStorage } from "../src/lib/storage/index";

const prisma = new PrismaClient();
const storage = getStorage();
const REFRESH_MEDIA = process.argv.includes("--refresh-media");

/** Real staff-authored Amharic post that must be preserved across seed runs. */
const PRESERVED_STAFF_SLUGS = new Set(["article"]);

const OLD_AUTHOR_USERNAMES = [
  "selamawit-bekele",
  "dawit-haile",
  "hanna-tesfaye",
  "yonas-alemu",
  "blen-mengistu",
];

const OLD_TAG_SLUGS = [
  "gerd",
  "economy",
  "ai-tech",
  "addis-ababa",
  "athletics",
  "diplomacy",
  "infrastructure",
  "culture",
];

function makeDoc(paragraphs: string[]) {
  return {
    type: "doc",
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

async function ensureUniqueMedia(
  adminId: string,
  filePath: string,
  meta: {
    key: string;
    keyName: string;
    altText: string;
    caption: string;
    credit: string;
  },
): Promise<string> {
  const existing = await prisma.media.findFirst({
    where: { originalName: meta.keyName, deletedAt: null },
    select: { id: true, storageKey: true },
  });

  if (existing && !REFRESH_MEDIA) {
    await prisma.media.update({
      where: { id: existing.id },
      data: {
        altText: meta.altText,
        caption: meta.caption,
        credit: meta.credit,
      },
    });
    return existing.id;
  }

  const rawBuffer = await fs.readFile(path.resolve(filePath));
  const processed = await sharp(rawBuffer, { failOn: "none" })
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .toColorspace("srgb")
    .webp({ quality: 84 })
    .toBuffer({ resolveWithObject: true });

  const original = await storage.put({
    buffer: processed.data,
    extension: "webp",
    contentType: "image/webp",
  });

  const media = existing
    ? await prisma.media.update({
        where: { id: existing.id },
        data: {
          sizeBytes: processed.data.byteLength,
          storageKey: original.storageKey,
          width: processed.info.width,
          height: processed.info.height,
          altText: meta.altText,
          caption: meta.caption,
          credit: meta.credit,
        },
      })
    : await prisma.media.create({
        data: {
          kind: "IMAGE",
          originalName: meta.keyName,
          mimeType: "image/webp",
          sizeBytes: processed.data.byteLength,
          storageKey: original.storageKey,
          width: processed.info.width,
          height: processed.info.height,
          altText: meta.altText,
          caption: meta.caption,
          credit: meta.credit,
          uploadedById: adminId,
        },
      });

  for (const v of [
    { label: "small", width: 480 },
    { label: "medium", width: 960 },
    { label: "large", width: 1600 },
  ]) {
    const out = await sharp(rawBuffer, { failOn: "none" })
      .rotate()
      .resize({ width: v.width, withoutEnlargement: true })
      .toColorspace("srgb")
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const stored = await storage.put({
      buffer: out.data,
      extension: "webp",
      contentType: "image/webp",
    });
    await prisma.mediaVariant.upsert({
      where: { mediaId_label: { mediaId: media.id, label: v.label } },
      update: {
        width: out.info.width || v.width,
        height: out.info.height || 0,
        storageKey: stored.storageKey,
        sizeBytes: out.data.byteLength,
      },
      create: {
        mediaId: media.id,
        label: v.label,
        width: out.info.width || v.width,
        height: out.info.height || 0,
        storageKey: stored.storageKey,
        sizeBytes: out.data.byteLength,
      },
    });
  }

  return media.id;
}

async function cleanupPreviousSeedData(newSlugs: Set<string>) {
  // 1. Clear homepage slots & breaking items so deleted articles don't linger
  await prisma.homepageSlot.deleteMany();
  await prisma.breakingNewsItem.deleteMany();

  // 2. Delete all old/duplicate articles except preserved staff posts and the new unique set
  const toDelete = await prisma.article.findMany({
    where: {
      slug: {
        notIn: [...PRESERVED_STAFF_SLUGS, ...newSlugs],
      },
    },
    select: { id: true, slug: true },
  });
  if (toDelete.length > 0) {
    await prisma.article.deleteMany({
      where: { id: { in: toDelete.map((a) => a.id) } },
    });
    console.log(`Removed ${toDelete.length} old/duplicate articles.`);
  }

  // 3. Remove old sample media + MediaObject blobs (now safe since articles referencing them are deleted)
  const oldMedia = await prisma.media.findMany({
    where: {
      OR: [
        { originalName: { startsWith: "seed-sample-" } },
        { originalName: "Screenshot 2026-11-11 133829.png" },
      ],
    },
    include: { variants: { select: { storageKey: true } } },
  });
  if (oldMedia.length > 0) {
    const keys = new Set<string>();
    for (const m of oldMedia) {
      keys.add(m.storageKey);
      for (const v of m.variants) keys.add(v.storageKey);
    }
    await prisma.media.deleteMany({
      where: { id: { in: oldMedia.map((m) => m.id) } },
    });
    await prisma.mediaObject.deleteMany({
      where: { storageKey: { in: [...keys] } },
    });
    console.log(
      `Removed ${oldMedia.length} old seed media records and ${keys.size} storage blobs.`,
    );
  }

  // 4. Remove old videos and podcasts copied from reference site
  await prisma.video.deleteMany({
    where: {
      slug: {
        in: [
          "morning-brief-budget-walias-coffee",
          "addis-corridor-transit-showcase",
          "berlin-marathon-podium-sweep-analysis",
          "addis-fintech-ai-showcase",
          "inside-the-gerd-grid-report",
        ],
      },
    },
  });
  await prisma.podcast.deleteMany({
    where: {
      slug: {
        in: [
          "addis-economic-dispatch-esx",
          "horn-perspectives-energy-corridors",
          "ethio-jazz-renaissance-podcast",
        ],
      },
    },
  });

  // 5. Remove old author profiles and old tags
  await prisma.authorProfile.deleteMany({
    where: { username: { in: OLD_AUTHOR_USERNAMES } },
  });
  await prisma.tag.deleteMany({
    where: { slug: { in: OLD_TAG_SLUGS } },
  });
}

async function main() {
  const admin = await prisma.user.findFirst({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (!admin) {
    throw new Error("No user found in DB. Create an admin user first.");
  }

  // 20 completely unique, real photojournalistic images — 1-to-1 with 20 new articles
  const mediaSpecs = [
    {
      key: "municipal-land-registry",
      file: "uploads/unique-seed/municipal-land-registry.jpg",
      alt: "Urban land surveyor operating a yellow electronic total station optical instrument on an orange tripod",
      caption:
        "Municipal cadastral teams deploy precision optical survey equipment to digitize parcel boundaries.",
      credit: "Photo: Frank C. Müller (CC BY-SA 4.0)",
    },
    {
      key: "rural-solar-water-grid",
      file: "uploads/unique-seed/rural-solar-water-grid.jpg",
      alt: "Community members gathered beside a photovoltaic solar array pumping fresh water in a rural farming village",
      caption:
        "Solar-powered borehole systems deliver clean irrigation and household water without diesel fuel.",
      credit: "Photo: Prabuddha Raj (CC BY-SA 4.0)",
    },
    {
      key: "digital-courtroom-system",
      file: "uploads/unique-seed/digital-courtroom-system.jpg",
      alt: "Wide interior view of a bright historic wood-paneled courtroom chamber with arched windows",
      caption:
        "Courtrooms are integrating electronic docket management and remote testimony tools.",
      credit: "Photo: Michael D Beckwith (CC0)",
    },
    {
      key: "rift-valley-geothermal",
      file: "uploads/unique-seed/rift-valley-geothermal.jpg",
      alt: "Insulated stainless geothermal steam pipelines running toward industrial power turbines with steam rising",
      caption:
        "Geothermal steam pipelines channeling clean subterranean thermal energy to industrial turbines.",
      credit: "Photo: Jack Catalano (CC BY 4.0)",
    },
    {
      key: "avocado-cold-chain-packhouse",
      file: "uploads/unique-seed/avocado-cold-chain-packhouse.jpg",
      alt: "Lush rows of flowering Hass avocado trees inside a commercial export orchard",
      caption:
        "Highland Hass avocado orchards supply cold-chain packhouses shipping fresh fruit to Europe.",
      credit: "Photo: B.navez (CC BY-SA 3.0)",
    },
    {
      key: "sheka-forest-honey-harvest",
      file: "uploads/unique-seed/sheka-forest-honey-harvest.jpg",
      alt: "Beekeeper closely inspecting a sunlit wooden frame filled with golden sealed honeycomb",
      caption:
        "Cooperative apiculturists inspect sealed golden honeycomb frames before cold extraction.",
      credit: "Photo: Lance Cheung / USDA (Public domain)",
    },
    {
      key: "entoto-satellite-cleanroom",
      file: "uploads/unique-seed/entoto-satellite-cleanroom.jpg",
      alt: "Two aerospace engineers wearing sterile blue cleanroom suits and gloves assembling a compact CubeSat spacecraft",
      caption:
        "Satellite engineers verify solar arrays and optical payloads inside a cleanroom integration bay.",
      credit: "Photo: Kim Shiflett (Public domain)",
    },
    {
      key: "highland-medical-drone",
      file: "uploads/unique-seed/highland-medical-drone.jpg",
      alt: "Fixed-wing white and red autonomous medical delivery drone launching above green terraced hills",
      caption:
        "Autonomous fixed-wing delivery aircraft launching medical supplies across mountainous terrain.",
      credit: "Photo: Roksenhorn (CC BY-SA 4.0)",
    },
    {
      key: "university-robotics-lab",
      file: "uploads/unique-seed/university-robotics-lab.jpg",
      alt: "Students and researchers working at computer monitors beside an autonomous wheeled robot rover in a sunlit university lab",
      caption:
        "Engineering students test autonomous navigation code and embedded hardware in campus robotics labs.",
      credit: "Photo: Joe Mabel (CC BY-SA 4.0)",
    },
    {
      key: "highlands-cycling-peloton",
      file: "uploads/unique-seed/highlands-cycling-peloton.jpg",
      alt: "Professional road cyclists in colorful team jerseys climbing a mountain stage in tight formation",
      caption:
        "International and domestic road cyclists drive the pace up a steep highland climb.",
      credit: "Photo: Hugo LUC (CC BY-SA 4.0)",
    },
    {
      key: "womens-basketball-arena",
      file: "uploads/unique-seed/womens-basketball-arena.jpg",
      alt: "Women basketball players moving the ball up a polished hardwood court during an indoor league game",
      caption:
        "Fast-paced hardwood action as women's clubs compete in continental qualifying play.",
      credit: "Photo: University of the Fraser Valley (CC BY 2.0)",
    },
    {
      key: "hawassa-swimming-lanes",
      file: "uploads/unique-seed/hawassa-swimming-lanes.jpg",
      alt: "Eight-lane Olympic competition swimming pool with starting blocks and tiered spectator seating",
      caption:
        "Championship aquatic venues host regional junior qualifiers and continental time trials.",
      credit: "Photo: PQ77wd (CC BY-SA 4.0)",
    },
    {
      key: "harar-textile-courtyard",
      file: "uploads/unique-seed/harar-textile-courtyard.jpg",
      alt: "Vibrant textile stalls and traditional garments displayed beside a yellow minaret and turquoise dome in Harar, Ethiopia",
      caption:
        "Textiles, artisanal garments, and historic architecture in Harar's bustling market quarter.",
      credit: "Photo: A. Davey (CC BY 2.0)",
    },
    {
      key: "addis-museum-pavilion",
      file: "uploads/unique-seed/addis-museum-pavilion.jpg",
      alt: "Guardian beside an open medieval Ethiopian illuminated Ge'ez parchment manuscript with vibrant hand-painted iconography",
      caption:
        "Centuries-old illuminated Ge'ez manuscripts preserved for scholarly and public exhibition.",
      credit: "Photo: A. Davey (CC BY 2.0)",
    },
    {
      key: "animation-studio-workstation",
      file: "uploads/unique-seed/animation-studio-workstation.jpg",
      alt: "Audio engineer hands adjusting faders on a warm backlit analog-digital film mixing console",
      caption:
        "Post-production sound designers master orchestral scores and spatial audio for Ethiopian cinema.",
      credit: "Photo: VACANT FEVER (CC BY-SA 2.0)",
    },
    {
      key: "subsea-fiber-cable-ship",
      file: "uploads/unique-seed/subsea-fiber-cable-ship.jpg",
      alt: "Large red-and-white specialized subsea cable-laying vessel moored at a coastal port",
      caption:
        "Dedicated cable-laying ships deploy armored submarine fiber lines linking coastal gateways.",
      credit: "Photo: Gordon Leggett (CC BY 4.0)",
    },
    {
      key: "savanna-wildlife-corridor",
      file: "uploads/unique-seed/savanna-wildlife-corridor.jpg",
      alt: "Family herd of African elephants walking across tall green savanna grassland under bright sky",
      caption:
        "Protected savanna migration corridors allow elephant herds to move safely across borders.",
      credit: "Photo: Cosal (CC BY-SA 4.0)",
    },
    {
      key: "vaccine-biotech-cleanroom",
      file: "uploads/unique-seed/vaccine-biotech-cleanroom.jpg",
      alt: "Biomedical researcher wearing blue nitrile gloves examining vaccine vials and syringe samples in a laboratory",
      caption:
        "Quality assurance researchers verify cold-chain vaccine stability inside clinical testing labs.",
      credit: "Photo: Nenad Stojkovic (CC BY 2.0)",
    },
    {
      key: "gondar-castle-restoration",
      file: "uploads/unique-seed/gondar-castle-restoration.jpg",
      alt: "View looking skyward through the restored stone arches and timber-beamed walls of Fasil Ghebbi in Gondar, Ethiopia",
      caption:
        "Stone masonry arches of the 17th-century Fasil Ghebbi royal enclosure in Gondar.",
      credit: "Photo: A.Savin (FAL)",
    },
    {
      key: "lake-tana-papyrus-boats",
      file: "uploads/unique-seed/lake-tana-papyrus-boats.jpg",
      alt: "Traditional woven papyrus tankwa reed boat resting on dark volcanic shoreline rocks at Lake Tana, Ethiopia",
      caption:
        "Traditional papyrus tankwa boat along the rocky volcanic shore of Lake Tana.",
      credit: "Photo: Felitsata (CC BY-SA 4.0)",
    },
  ];

  // 20 brand-new, 100% original news stories (14 EN across all 7 categories + 6 AM)
  const now = Date.now();
  const hour = 60 * 60 * 1000;

  const articles = [
    // POLITICS
    {
      slug: "ethiopia-municipal-digital-land-registry",
      language: ContentLanguage.en,
      category: "politics",
      author: "mekdes-tadesse",
      media: "municipal-land-registry",
      hoursAgo: 1.5,
      isFeatured: true,
      isBreaking: true,
      pinToCategory: true,
      tags: ["land-reform", "governance", "urban-policy"],
      headline:
        "Ethiopia rolls out biometric municipal land registry across twelve regional capitals",
      subheadline:
        "Title deeds and urban zoning maps move to tamper-evident digital ledgers to cut property disputes and speed mortgage approvals.",
      summary:
        "Twelve regional cities have activated linked geospatial parcel registries that verify title deeds within minutes and curb overlapping land claims.",
      paragraphs: [
        "Municipal urban planning authorities launched an interconnected digital cadastre across twelve regional capitals on Thursday, replacing paper deed books with high-precision GPS parcel surveys and biometric owner verification.",
        "Under the new framework, surveyors use satellite-linked total stations to map residential and commercial plots down to centimeter tolerances before sealing ownership records in an auditable national registry.",
        "Housing finance officials said commercial lenders can now confirm collateral validity in under an hour, cutting mortgage origination delays from several weeks to three business days.",
        "Civic watchdogs welcomed public kiosk access that lets citizens inspect zoning boundaries and lease statuses without intermediary brokers.",
      ],
    },
    {
      slug: "parliament-passes-clean-water-utility-act",
      language: ContentLanguage.en,
      category: "politics",
      author: "mekdes-tadesse",
      media: "rural-solar-water-grid",
      hoursAgo: 5,
      tags: ["clean-water", "governance", "solar-energy"],
      headline:
        "Lawmakers adopt Rural Water Utility Modernization Act to expand solar borehole grids",
      summary:
        "New legislation creates community maintenance funds and off-grid solar pumping standards for 340 highland and lowland woredas.",
      paragraphs: [
        "Lawmakers voted Thursday to establish dedicated municipal water-board charters aimed at keeping rural solar borehole pumps operational year-round.",
        "Instead of relying on expensive diesel deliveries, regional water bureaus will standardize photovoltaic pump arrays paired with telemetry sensors that alert technicians before storage tanks run dry.",
        "Community cooperatives retain tariff revenues locally to pay certified mechanics and stock spare seals, valves, and inverters.",
      ],
    },
    {
      slug: "ethiopia-digital-court-e-filing-am",
      language: ContentLanguage.am,
      category: "politics",
      author: "mekdes-tadesse",
      media: "digital-courtroom-system",
      hoursAgo: 3,
      isBreaking: true,
      pinToCategory: true,
      tags: ["governance", "digital-justice"],
      headline:
        "የፌዴራል ፍርድ ቤቶች የክስ መዝገቦችን በሙሉ በዲጂታል ሥርዓት የሚመዘግቡበት አዲስ አሠራር ጀመሩ",
      subheadline:
        "ጠበቆች እና ባለጉዳዮች የችሎት ቀጠሮዎችንና የሰነድ ማስረጃዎችን በመስመር ላይ መከታተል የሚያስችል መድረክ ተዘርግቷል።",
      summary:
        "አዲሱ የኤሌክትሮኒክ የፍርድ ቤት መዝገብ አሠራር የወረቀት ምልልስን በመቀነስ የፍትሕ አሰጣጥ ፍጥነትን ለማሳደግ ያለመ ነው።",
      paragraphs: [
        "የፌዴራል ፍርድ ቤቶች በአዲስ አበባ እና በድሬዳዋ ምድብ ችሎቶች የክስ አመዘጋገብን፣ የቀጠሮ አሰጣጥን እና የሰነድ ልውውጥን ሙሉ በሙሉ ወደ ዲጂታል ሥርዓት አሸጋግረዋል።",
        "በአዲሱ አሠራር መሠረት ባለጉዳዮች በአካል ሳይገኙ የፍርድ ሂደታቸውን ደረጃ እና የችሎት መርሐ ግብሮችን በመስመር ላይ መከታተል ይችላሉ።",
        "የፍትሕ ዘርፍ ባለሙያዎች ሥርዓቱ የፋይል መጥፋትን በማስቀረት የፍርድ ቤቶችን ግልጽነትና ቅልጥፍና እንደሚያሳድግ ገልጸዋል።",
      ],
    },

    // BUSINESS
    {
      slug: "hawassa-geothermal-steam-industrial-park",
      language: ContentLanguage.en,
      category: "business",
      author: "bereket-solomon",
      media: "rift-valley-geothermal",
      hoursAgo: 2.5,
      isFeatured: true,
      isBreaking: true,
      pinToCategory: true,
      tags: ["geothermal", "clean-industry"],
      headline:
        "Rift Valley geothermal plant feeds clean industrial steam to Hawassa textile exporters",
      subheadline:
        "Dedicated subterranean heat pipelines replace imported heavy fuel oil boilers across zero-emission manufacturing sheds.",
      summary:
        "Textile and garment factories in Hawassa have begun tapping direct Rift Valley geothermal steam, slashing factory energy costs and carbon footprints.",
      paragraphs: [
        "Engineers completed a 14-kilometer insulated pipeline linking Rift Valley geothermal wellheads directly to garment dyeing and finishing facilities in Hawassa.",
        "Previously reliant on imported bunker fuel for high-temperature process steam, participating manufacturers reported a 34 percent drop in thermal energy expenses during initial commercial runs.",
        "European apparel buyers increasingly require verified low-carbon production audits, giving Ethiopian textile exporters a decisive compliance advantage over coal-powered competitors.",
      ],
    },
    {
      slug: "dire-dawa-avocado-cold-chain-exports",
      language: ContentLanguage.en,
      category: "business",
      author: "bereket-solomon",
      media: "avocado-cold-chain-packhouse",
      hoursAgo: 9,
      tags: ["agritech", "exports"],
      headline:
        "Dire Dawa cold-chain hub ships record Hass avocado volumes to European supermarkets",
      summary:
        "Pre-cooled refrigerated containers and cooperative outgrower contracts lift horticultural export earnings across eastern and southern valleys.",
      paragraphs: [
        "Agro-processors operating out of Dire Dawa's refrigerated logistics park dispatched 420 metric tons of graded Hass avocados this month to retail chains in the Netherlands and France.",
        "Outgrower cooperatives receive grafted saplings, drip-irrigation scheduling, and optical blemish sorting that doubles pack-out export yields compared to open-market sales.",
        "Cold-chain operators plan to add mango and green bean blast-chilling lines ahead of the next harvest window.",
      ],
    },
    {
      slug: "jimma-honey-export-cooperative-am",
      language: ContentLanguage.am,
      category: "business",
      author: "bereket-solomon",
      media: "sheka-forest-honey-harvest",
      hoursAgo: 6,
      tags: ["exports", "agritech"],
      headline:
        "የጅማና የሸካ ንብ አርቢ ኅብረት ሥራ ማኅበራት የኦርጋኒክ ማር ወደ መካከለኛው ምሥራቅ መላክ ጀመሩ",
      summary:
        "ዘመናዊ የማር ማጣሪያና የጥራት ማረጋገጫ ላብራቶሪዎች የደን አካባቢ አርሶ አደሮችን ገቢ በከፍተኛ ሁኔታ አሳድገዋል።",
      paragraphs: [
        "በደቡብ ምዕራብ ኢትዮጵያ የሚገኙ 18 የንብ አርቢ ኅብረት ሥራ ማኅበራት የተፈጥሮ የደን ማርን በዓለም አቀፍ ደረጃ አሽገው ወደ ባሕረ ሰላጤው ሀገራት መላክ ጀምረዋል።",
        "በጅማ የተቋቋመው የጥራት ምርመራ ማዕከል የእርጥበት መጠንን እና የንጽሕና ደረጃን በመለካት ለኤክስፖርት ገበያው ብቁ የሆነ ምርት እንዲቀርብ አስችሏል።",
        "አርሶ አደሮች ከባሕላዊ ቀፎ ይልቅ ዘመናዊ ቀፎዎችን በመጠቀማቸው የምርት መጠናቸው በእጥፍ መጨመሩ ተገልጿል።",
      ],
    },

    // TECHNOLOGY
    {
      slug: "entoto-observatory-earth-imaging-cubesat",
      language: ContentLanguage.en,
      category: "technology",
      author: "tigist-asfaw",
      media: "entoto-satellite-cleanroom",
      hoursAgo: 4,
      isFeatured: true,
      pinToCategory: true,
      tags: ["space-tech", "agritech"],
      headline:
        "Entoto space engineers calibrate new multispectral Earth-observation CubeSat for crop mapping",
      subheadline:
        "Compact 6U satellite sensors track watershed moisture, forest cover, and highland teff yields across seasonal windows.",
      summary:
        "Aerospace researchers atop Mount Entoto completed thermal-vacuum optical calibration on a 6U multispectral CubeSat built for precision agriculture and forestry.",
      paragraphs: [
        "Inside an ISO-certified cleanroom at the Entoto Space Science complex, Ethiopian aerospace engineers finalized lens alignment on an imaging CubeSat equipped with near-infrared agricultural bands.",
        "Once placed in sun-synchronous orbit, the spacecraft will capture 4-meter resolution imagery across river basins every five days, enabling agronomists to detect soil moisture stress early.",
        "Open telemetry feeds will be shared directly with regional universities, forestry monitors, and watershed restoration teams.",
      ],
    },
    {
      slug: "addis-medical-drone-blood-delivery",
      language: ContentLanguage.en,
      category: "technology",
      author: "tigist-asfaw",
      media: "highland-medical-drone",
      hoursAgo: 11,
      tags: ["biotech", "rural-health"],
      headline:
        "Autonomous medical drones cut highland clinic blood and vaccine delivery to 28 minutes",
      summary:
        "Fixed-wing electric aircraft bypass winding mountain roads to parachute refrigerated blood units directly to remote health posts.",
      paragraphs: [
        "Regional health authorities expanded an autonomous drone logistics network serving 46 mountainous health centers where seasonal landslides frequently sever road access.",
        "Each electric aircraft launches from a central blood bank hub and drops temperature-monitored medical parcels via biodegradable parachutes within 28 minutes of an SMS request.",
        "Maternal clinic directors reported zero emergency blood stockouts over the first four months of operations.",
      ],
    },
    {
      slug: "ethiopian-universities-open-robotics-lab-am",
      language: ContentLanguage.am,
      category: "technology",
      author: "tigist-asfaw",
      media: "university-robotics-lab",
      hoursAgo: 10,
      tags: ["robotics", "space-tech"],
      headline:
        "በባሕር ዳር እና በመቀሌ ዩኒቨርሲቲዎች የተማሪዎች ሮቦቲክስና ሴሚኮንዳክተር ዲዛይን ላብራቶሪዎች ተከፈቱ",
      summary:
        "አዳዲስ የምርምር ማዕከላት በግብርና አውቶሜሽን እና በአነስተኛ ኤሌክትሮኒክስ ዲዛይን ላይ ያተኮሩ የተማሪዎች ፕሮጀክቶችን ያግዛሉ።",
      paragraphs: [
        "የምሕንድስና ተማሪዎች ራሳቸውን ችለው የግብርና ዳሰሳ ሮቦቶችን እና የኤሌክትሮኒክስ ሰርኪዩት ቦርዶችን እንዲሠሩ የሚያስችሉ ሁለት ዘመናዊ ላብራቶሪዎች ተመርቀዋል።",
        "ማዕከላቱ በ3ዲ ማተሚያዎች፣ በከፍተኛ ፍጥነት ዳታ ማቀነባበሪያ ኮምፒውተሮች እና በሲሙሌሽን ሶፍትዌሮች የተሟሉ ናቸው።",
        "ተመራማሪዎች የአገር ውስጥ የኢንዱስትሪ ችግሮችን የሚፈቱ ተግባራዊ የቴክኖሎጂ ውጤቶች በቅርቡ ለገበያ እንደሚቀርቡ ገልጸዋል።",
      ],
    },

    // SPORTS
    {
      slug: "ethiopian-cycling-tour-simien-climb",
      language: ContentLanguage.en,
      category: "sports",
      author: "nahom-abebe",
      media: "highlands-cycling-peloton",
      hoursAgo: 4.5,
      isFeatured: true,
      pinToCategory: true,
      tags: ["cycling"],
      headline:
        "High-altitude Tour of the Highlands draws international pro peloton to Gondar and Lalibela",
      subheadline:
        "Six-stage UCI-sanctioned road race tests climbers above 3,000 meters across dramatic northern escarpments.",
      summary:
        "Fourteen continental and national cycling squads tackle brutal mountain passes between Gondar, Debark, and Lalibela in a six-day stage race.",
      paragraphs: [
        "Cheering crowds lined cobblestone climbs and highland switchbacks as the six-stage Tour of the Highlands flagged off across northern Ethiopia.",
        "With summit finishes climbing above 3,100 meters, Ethiopian and Eritrean climbing specialists pushed an unrelenting tempo on the queen stage.",
        "Race organizers noted that UCI points on offer have attracted European development teams seeking rarefied altitude endurance blocks.",
      ],
    },
    {
      slug: "addis-womens-basketball-africa-league",
      language: ContentLanguage.en,
      category: "sports",
      author: "nahom-abebe",
      media: "womens-basketball-arena",
      hoursAgo: 14,
      tags: ["basketball"],
      headline:
        "Addis Ababa Flames clinch historic spot in Women's Basketball League Africa semifinals",
      summary:
        "Stifling perimeter defense and fourth-quarter transition scoring propel Ethiopia's women's champions into continental final four.",
      paragraphs: [
        "Backed by a roaring capacity crowd, the Addis Ababa Flames overturned a nine-point third-quarter deficit to book their maiden semifinal berth in continental women's basketball.",
        "Point guard Selam Tesfaye scored 24 points with nine assists while anchoring a full-court press that forced 17 second-half turnovers.",
        "League officials credited expanded youth school courts in Addis Ababa, Adama, and Hawassa for the rapid rise in women's club talent.",
      ],
    },
    {
      slug: "hawassa-youth-swimming-championship-am",
      language: ContentLanguage.am,
      category: "sports",
      author: "nahom-abebe",
      media: "hawassa-swimming-lanes",
      hoursAgo: 15,
      tags: ["aquatics"],
      headline:
        "በሐዋሳ የተካሄደው የምሥራቅ አፍሪካ የታዳጊዎች የውኃ ዋና ውድድር በአዲስ ክብረ ወሰኖች ተጠናቀቀ",
      summary:
        "ከስድስት የቀጠናው ሀገራት የተውጣጡ ወጣት ዋናተኞች በነፃ እና በቢራቢሮ ዋና ዘርፎች አዲስ ሰዓት አስመዝግበዋል።",
      paragraphs: [
        "ለሦስት ቀናት በሐዋሳ ዓለም አቀፍ የውኃ ዋና ማዕከል ሲካሄድ የቆየው የምሥራቅ አፍሪካ የታዳጊዎች ሻምፒዮና በድምቀት ተጠናቋል።",
        "በውድድሩ ላይ የተሳተፉ ወጣት አትሌቶች በ100 ሜትር እና በ200 ሜትር ነፃ ዋና ውድድሮች ሦስት አዳዲስ የቀጠናው ክብረ ወሰኖችን ሰብረዋል።",
        "የውኃ ስፖርቶች ፌዴሬሽን በክልል ከተሞች ተጨማሪ የመዋኛ ገንዳዎችና የማሠልጠኛ አካዳሚዎች እንደሚገነቡ አስታውቋል።",
      ],
    },

    // ENTERTAINMENT
    {
      slug: "harar-jugol-ceramic-art-biennale",
      language: ContentLanguage.en,
      category: "entertainment",
      author: "lidiya-girma",
      media: "harar-textile-courtyard",
      hoursAgo: 7,
      pinToCategory: true,
      tags: ["heritage", "craft-arts"],
      headline:
        "Harar Jugol hosts debut Contemporary Craft and Textile Biennale inside historic stone courtyards",
      summary:
        "Weavers, natural indigo dyers, and ceramicists transform centuries-old walled alleys into open-air gallery installations.",
      paragraphs: [
        "Artisans and contemporary designers from across the Horn of Africa gathered inside Harar's UNESCO-listed walled city for the inaugural Craft and Textile Biennale.",
        "Hand-loomed cotton wraps, basketry dyed with local botanical pigments, and sculpted stoneware vessels were exhibited inside restored limestone courtyards.",
        "Curators emphasized direct collaboration between master guild weavers and young industrial designers creating export-ready homeware.",
      ],
    },
    {
      slug: "addis-modern-architecture-museum-wing",
      language: ContentLanguage.en,
      category: "entertainment",
      author: "lidiya-girma",
      media: "addis-museum-pavilion",
      hoursAgo: 17,
      tags: ["heritage", "manuscripts"],
      headline:
        "National Museum unveils climate-controlled pavilion for Aksumite and medieval manuscripts",
      summary:
        "Low-UV archival lighting and multispectral digitization desks preserve fragile parchment illuminations for public viewing.",
      paragraphs: [
        "Conservation specialists opened a purpose-built archival gallery dedicated to preserving centuries-old illuminated Ge'ez parchment codices and royal chronicles.",
        "Humidity-stabilized vitrines and fiber-optic cold lighting allow visitors to study intricate mineral-pigment paintings without exposing vellum leaves to heat damage.",
        "Alongside the physical exhibition, a high-resolution digital reading room gives historians worldwide open access to cataloged folios.",
      ],
    },
    {
      slug: "ethiopian-sound-film-mixing-am",
      language: ContentLanguage.am,
      category: "entertainment",
      author: "lidiya-girma",
      media: "animation-studio-workstation",
      hoursAgo: 12,
      tags: ["cinema", "craft-arts"],
      headline:
        "በአዲስ አበባ የተቋቋመው የፊልም ድምፅና ሙዚቃ ማቀነባበሪያ ስቱዲዮ ለዓለም አቀፍ መድረኮች አገልግሎት መስጠት ጀመረ",
      summary:
        "ዘመናዊ የሲኒማ ድምፅ ማቀነባበሪያ መሣሪያዎች የኢትዮጵያን ፊልሞች የጥራት ደረጃ ወደ ዓለም አቀፍ ስታንዳርድ ከፍ አድርገዋል።",
      paragraphs: [
        "በአዲስ አበባ የተከፈተው አዲሱ የድኅረ-ምርት የድምፅና የሙዚቃ ስቱዲዮ ለሀገር ውስጥና ለምሥራቅ አፍሪካ ፊልም ሠሪዎች ዓለም አቀፍ ደረጃውን የጠበቀ የድምፅ ቅንብር አገልግሎት መስጠት ጀምሯል።",
        "ስቱዲዮው ባሕላዊ የሙዚቃ መሣሪያዎችን ከዲጂታል የሲኒማ ድምፅ ቴክኖሎጂ ጋር በማዋሃድ ለቲያትርና ለስትሪሚንግ መድረኮች የሚሆኑ ምርቶችን ያዘጋጃል።",
        "ወጣት የድምፅ መሐንዲሶች በስቱዲዮው የሙያ ሥልጠና እያገኙ መሆናቸው ተገልጿል።",
      ],
    },

    // WORLD
    {
      slug: "indian-ocean-subsea-cable-horn-landing",
      language: ContentLanguage.en,
      category: "world",
      author: "robinson-karanja",
      media: "subsea-fiber-cable-ship",
      hoursAgo: 5.5,
      isFeatured: true,
      pinToCategory: true,
      tags: ["subsea-cable", "digital-economy"],
      headline:
        "New 14,000-kilometer subsea fiber cable boosts East African cloud and banking bandwidth",
      summary:
        "Cable-laying vessels complete coastal landings linking Red Sea and Indian Ocean terrestrial fiber rings to inland data hubs.",
      paragraphs: [
        "Specialized marine cable ships completed deep-water splicing on a high-capacity 14,000-kilometer submarine fiber system connecting East Africa to South Asia and Mediterranean internet exchanges.",
        "Redundant terrestrial backhaul routes into Ethiopia, Kenya, and Uganda cut international cloud round-trip latency by nearly 40 milliseconds.",
        "Telecom engineers said diverse submarine landings significantly lower outage risks caused by single-corridor anchor drags.",
      ],
    },
    {
      slug: "nairobi-addis-wildlife-migration-treaty",
      language: ContentLanguage.en,
      category: "world",
      author: "robinson-karanja",
      media: "savanna-wildlife-corridor",
      hoursAgo: 20,
      tags: ["conservation"],
      headline:
        "East African conservation pact opens satellite-tracked cross-border elephant corridors",
      summary:
        "Joint ranger patrols and community eco-conservancies protect seasonal savanna migration routes linking southern Ethiopia and northern Kenya.",
      paragraphs: [
        "Wildlife ministers signed a binding cross-border habitat accord establishing unfenced migration corridors for savanna elephants, cheetahs, and Grevy's zebras.",
        "Solar-powered geofencing collars warn pastoralist settlements ahead of seasonal herd movements, reducing crop conflict while supporting community eco-tourism revenues.",
      ],
    },
    {
      slug: "geneva-global-vaccine-coldchain-pact-am",
      language: ContentLanguage.am,
      category: "world",
      author: "robinson-karanja",
      media: "vaccine-biotech-cleanroom",
      hoursAgo: 18,
      tags: ["biotech", "global-health"],
      headline:
        "በጄኔቫ የተካሄደው የዓለም ጤና ጉባኤ በአፍሪካ የክትባት ማምረቻ ማዕከላትን ለማጠናከር ስምምነት ላይ ደረሰ",
      summary:
        "ዓለም አቀፍ የጤና አጋሮች በአህጉሪቱ ለሚገነቡ የባዮቴክኖሎጂ ፋብሪካዎች የቴክኖሎጂ ሽግግርና የፋይናንስ ድጋፍ ለማድረግ ወስነዋል።",
      paragraphs: [
        "በጄኔቫ በተጠናቀቀው ዓለም አቀፍ የጤና ደህንነት ጉባኤ በምሥራቅና በምዕራብ አፍሪካ የሚገኙ የክትባትና የመድኃኒት ማምረቻ ማዕከላትን አቅም ለማሳደግ አዲስ የፋይናንስ ማዕቀፍ ጸድቋል።",
        "ስምምነቱ የምርምር ላብራቶሪዎችን ማዘመንን፣ የቀዝቃዛ ሰንሰለት ማከማቻዎችን ማስፋፋትን እና የጥራት ቁጥጥር ባለሙያዎችን ማሠልጠንን ያካትታል።",
      ],
    },

    // NATIONAL
    {
      slug: "gondar-historic-palace-laser-restoration",
      language: ContentLanguage.en,
      category: "national",
      author: "lidiya-girma",
      media: "gondar-castle-restoration",
      hoursAgo: 8,
      pinToCategory: true,
      tags: ["heritage"],
      headline:
        "3D LiDAR preservation team completes structural conservation of Gondar's Fasil Ghebbi castles",
      summary:
        "Millimeter-accurate laser scans guide traditional lime-mortar restoration across the 17th-century royal basalt enclosure.",
      paragraphs: [
        "Heritage engineers and master masons wrapped up an eighteen-month structural stabilization effort across the 17th-century palaces and stone pavilions of Fasil Ghebbi in Gondar.",
        "Using tripod-mounted 3D LiDAR scanners, conservationists mapped hairline masonry fissures before applying breathable traditional lime mortar matched to original volcanic basalt.",
        "Tourism officials said illuminated evening walkways and upgraded interpretive signage are already welcoming rising numbers of domestic and international visitors.",
      ],
    },
    {
      slug: "lake-tana-papyrus-wetland-sanctuary",
      language: ContentLanguage.en,
      category: "national",
      author: "tigist-asfaw",
      media: "lake-tana-papyrus-boats",
      hoursAgo: 16,
      tags: ["conservation", "clean-water"],
      headline:
        "Lake Tana wetland restoration clears invasive water hyacinth from 1,800 hectares of shoreline",
      summary:
        "Mechanical harvesters and lakeside youth cooperatives revive native papyrus reed beds and traditional tankwa fishing grounds.",
      paragraphs: [
        "Environmental crews and lakeside communities restored 1,800 hectares of Lake Tana's northern wetlands after clearing dense mats of invasive water hyacinth.",
        "Harvested plant biomass is now pressed into organic compost briquettes by local youth enterprises, turning an ecological threat into agricultural income.",
        "Fisheries biologists report rapid recovery of native Nile tilapia spawning zones among newly replanted papyrus stands.",
      ],
    },
  ];

  // Clean all previous duplicate/reference-site data first
  const newSlugs = new Set(articles.map((a) => a.slug));
  await cleanupPreviousSeedData(newSlugs);

  // 1. Register 20 unique topic-matched photographs
  const mediaMap: Record<string, string> = {};
  for (const spec of mediaSpecs) {
    mediaMap[spec.key] = await ensureUniqueMedia(admin.id, spec.file, {
      key: spec.key,
      keyName: `unique-news-${spec.key}.webp`,
      altText: spec.alt,
      caption: spec.caption,
      credit: spec.credit,
    });
  }
  console.log("Unique media ready:", Object.keys(mediaMap).length);

  // 2. Ensure 6 brand-new journalist author profiles
  const authorsSpec = [
    {
      username: "mekdes-tadesse",
      displayName: "Mekdes Tadesse",
      bio: "Chief Governance & Public Policy Correspondent based in Addis Ababa.",
    },
    {
      username: "bereket-solomon",
      displayName: "Bereket Solomon",
      bio: "Industrial Policy, Clean Manufacturing & Agricultural Exports Editor.",
    },
    {
      username: "tigist-asfaw",
      displayName: "Tigist Asfaw",
      bio: "Space Science, Medical Logistics & Environmental Tech Reporter.",
    },
    {
      username: "robinson-karanja",
      displayName: "Robinson Karanja",
      bio: "East Africa, Subsea Infrastructure & Global Health Correspondent.",
    },
    {
      username: "nahom-abebe",
      displayName: "Nahom Abebe",
      bio: "Cycling, Basketball & Regional Aquatics Sports Writer.",
    },
    {
      username: "lidiya-girma",
      displayName: "Lidiya Girma",
      bio: "Architectural Conservation, Craft Arts & Cinema Desk Editor.",
    },
  ];

  const authorMap: Record<string, string> = {};
  for (const a of authorsSpec) {
    const profile = await prisma.authorProfile.upsert({
      where: { username: a.username },
      update: { displayName: a.displayName, bio: a.bio, isPublic: true },
      create: {
        username: a.username,
        displayName: a.displayName,
        bio: a.bio,
        isPublic: true,
      },
    });
    authorMap[a.username] = profile.id;
  }

  // 3. Ensure fresh tags
  const tagSlugs = [
    { name: "Land Reform", slug: "land-reform" },
    { name: "Governance", slug: "governance" },
    { name: "Urban Policy", slug: "urban-policy" },
    { name: "Clean Water", slug: "clean-water" },
    { name: "Solar Energy", slug: "solar-energy" },
    { name: "Digital Justice", slug: "digital-justice" },
    { name: "Geothermal", slug: "geothermal" },
    { name: "Clean Industry", slug: "clean-industry" },
    { name: "Agritech", slug: "agritech" },
    { name: "Exports", slug: "exports" },
    { name: "Space Tech", slug: "space-tech" },
    { name: "Biotech", slug: "biotech" },
    { name: "Rural Health", slug: "rural-health" },
    { name: "Robotics", slug: "robotics" },
    { name: "Cycling", slug: "cycling" },
    { name: "Basketball", slug: "basketball" },
    { name: "Aquatics", slug: "aquatics" },
    { name: "Heritage", slug: "heritage" },
    { name: "Craft Arts", slug: "craft-arts" },
    { name: "Manuscripts", slug: "manuscripts" },
    { name: "Cinema", slug: "cinema" },
    { name: "Subsea Cable", slug: "subsea-cable" },
    { name: "Digital Economy", slug: "digital-economy" },
    { name: "Conservation", slug: "conservation" },
    { name: "Global Health", slug: "global-health" },
  ];
  const tagMap: Record<string, string> = {};
  for (const t of tagSlugs) {
    const tag = await prisma.tag.upsert({
      where: { slug: t.slug },
      update: { name: t.name },
      create: t,
    });
    tagMap[t.slug] = tag.id;
  }

  // 4. Categories lookup
  const categories = await prisma.category.findMany({ where: { isActive: true } });
  const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));

  const createdIds: Record<string, string> = {};
  for (const a of articles) {
    const cat = catBySlug[a.category];
    if (!cat) continue;
    const publishedAt = new Date(now - a.hoursAgo * hour);
    const bodyPlain = [a.headline, a.subheadline || "", a.summary, ...a.paragraphs].join(" ");
    const readingTimeMinutes = Math.max(
      1,
      Math.ceil(a.paragraphs.join(" ").split(/\s+/).length / 180),
    );

    const record = await prisma.article.upsert({
      where: {
        slug_language: { slug: a.slug, language: a.language },
      },
      update: {
        headline: a.headline,
        subheadline: a.subheadline ?? null,
        summary: a.summary.slice(0, 300),
        body: makeDoc(a.paragraphs),
        bodyPlain,
        status: ArticleStatus.PUBLISHED,
        deletedAt: null,
        hideFromHomepage: false,
        categoryId: cat.id,
        authorId: admin.id,
        authorProfileId: authorMap[a.author],
        featuredMediaId: mediaMap[a.media],
        isFeatured: Boolean(a.isFeatured),
        isBreaking: Boolean(a.isBreaking),
        pinToCategory: Boolean(a.pinToCategory),
        breakingExpiresAt: a.isBreaking ? new Date(now + 7 * 24 * hour) : null,
        publishedAt,
        readingTimeMinutes,
        seoTitle: a.headline.slice(0, 70),
        seoDescription: a.summary.slice(0, 160),
      },
      create: {
        slug: a.slug,
        language: a.language,
        headline: a.headline,
        subheadline: a.subheadline ?? null,
        summary: a.summary.slice(0, 300),
        body: makeDoc(a.paragraphs),
        bodyPlain,
        status: ArticleStatus.PUBLISHED,
        categoryId: cat.id,
        authorId: admin.id,
        authorProfileId: authorMap[a.author],
        featuredMediaId: mediaMap[a.media],
        isFeatured: Boolean(a.isFeatured),
        isBreaking: Boolean(a.isBreaking),
        pinToCategory: Boolean(a.pinToCategory),
        breakingExpiresAt: a.isBreaking ? new Date(now + 7 * 24 * hour) : null,
        publishedAt,
        readingTimeMinutes,
        seoTitle: a.headline.slice(0, 70),
        seoDescription: a.summary.slice(0, 160),
      },
    });
    createdIds[a.slug] = record.id;

    const tagRows = (a.tags || [])
      .map((tagSlug) => tagMap[tagSlug])
      .filter((tagId): tagId is string => Boolean(tagId))
      .map((tagId) => ({ articleId: record.id, tagId }));
    if (tagRows.length > 0) {
      await prisma.articleTag.createMany({
        data: tagRows,
        skipDuplicates: true,
      });
    }
  }
  console.log("Unique articles seeded:", Object.keys(createdIds).length);

  // 5. Configure Hero LEAD + Top Stories SECONDARY HomepageSlots
  const leadId = createdIds["ethiopia-municipal-digital-land-registry"];
  const secondarySlugs = [
    "hawassa-geothermal-steam-industrial-park",
    "entoto-observatory-earth-imaging-cubesat",
    "ethiopian-cycling-tour-simien-climb",
    "indian-ocean-subsea-cable-horn-landing",
  ];
  if (leadId) {
    await prisma.homepageSlot.create({
      data: {
        type: HomepageSlotType.LEAD,
        position: 0,
        articleId: leadId,
      },
    });
    for (let i = 0; i < secondarySlugs.length; i++) {
      const id = createdIds[secondarySlugs[i]];
      if (!id) continue;
      await prisma.homepageSlot.create({
        data: {
          type: HomepageSlotType.SECONDARY,
          position: i + 1,
          articleId: id,
        },
      });
    }
  }

  // 6. Configure HomepageCategory order across all 7 desks
  const desiredCats = [
    "politics",
    "business",
    "technology",
    "national",
    "world",
    "entertainment",
    "sports",
  ];
  await prisma.homepageCategory.deleteMany();
  let pos = 1;
  for (const slug of desiredCats) {
    const c = catBySlug[slug];
    if (!c) continue;
    await prisma.homepageCategory.create({
      data: { categoryId: c.id, position: pos++ },
    });
  }

  // 7. Seed brand-new unique Videos
  const videos = [
    {
      title: "Inside Entoto Observatory: Calibrating Ethiopia's Crop-Mapping CubeSat",
      slug: "entoto-cubesat-launch-briefing",
      description:
        "Aerospace engineers walk through thermal-vacuum optical testing ahead of the new multispectral satellite's orbit.",
      provider: "youtube",
      providerId: "aqz-KE-bpKQ",
      categorySlug: "technology",
      hoursAgo: 4,
    },
    {
      title: "Rift Valley Steam: Geothermal Energy Powers Hawassa Exporters",
      slug: "hawassa-geothermal-clean-steam",
      description:
        "How zero-emission subterranean steam lines cut fuel imports for East African manufacturers.",
      provider: "youtube",
      providerId: "M7lc1UVf-VE",
      categorySlug: "business",
      hoursAgo: 12,
    },
    {
      title: "Tour of the Highlands: Climbing the Simien Escarpment",
      slug: "highlands-cycling-tour-recap",
      description:
        "High-altitude road racing stages from Gondar to Lalibela above 3,000 meters.",
      provider: "youtube",
      providerId: "ScMzIvxBSi4",
      categorySlug: "sports",
      hoursAgo: 20,
    },
    {
      title: "Harar Jugol Craft Biennale: Inside the Walled City Courtyards",
      slug: "harar-craft-biennale-tour",
      description:
        "Master weavers, natural dyers, and ceramicists transform historic Harar limestone homes.",
      provider: "youtube",
      providerId: "jNQXAC9IVRw",
      categorySlug: "entertainment",
      hoursAgo: 32,
    },
  ];
  for (const v of videos) {
    await prisma.video.upsert({
      where: { slug: v.slug },
      update: {
        title: v.title,
        description: v.description,
        provider: v.provider,
        providerId: v.providerId,
        categoryId: catBySlug[v.categorySlug]?.id ?? null,
        status: ArticleStatus.PUBLISHED,
        deletedAt: null,
        publishedAt: new Date(now - v.hoursAgo * hour),
      },
      create: {
        title: v.title,
        slug: v.slug,
        description: v.description,
        provider: v.provider,
        providerId: v.providerId,
        categoryId: catBySlug[v.categorySlug]?.id ?? null,
        language: ContentLanguage.en,
        status: ArticleStatus.PUBLISHED,
        publishedAt: new Date(now - v.hoursAgo * hour),
      },
    });
  }

  // 8. Seed brand-new unique Podcasts
  const podcasts = [
    {
      title: "Orbit & Harvest: Satellites, Medical Drones, and Highland Clinics",
      slug: "gvn-science-orbit-episode-1",
      episodeNumber: 1,
      showNotes:
        "Tigist Asfaw talks with aerospace researchers at Entoto and autonomous drone dispatchers serving remote mountain health posts.",
      audioUrl: "/audio/sample-briefing.wav",
      categorySlug: "technology",
      hoursAgo: 8,
    },
    {
      title: "Geothermal & Cold Chains: Ethiopia's Green Export Shift",
      slug: "gvn-industrial-corridors-episode-2",
      episodeNumber: 2,
      showNotes:
        "Bereket Solomon examines direct Rift Valley steam pipelines and Dire Dawa's horticultural cold-storage boom.",
      audioUrl: "/audio/sample-briefing.wav",
      categorySlug: "business",
      hoursAgo: 26,
    },
    {
      title: "Laser Scans & Illuminated Folios: Saving Gondar and Aksum Heritage",
      slug: "gvn-heritage-preservation-episode-3",
      episodeNumber: 3,
      showNotes:
        "Lidiya Girma joins LiDAR conservation architects at Fasil Ghebbi and manuscript archivists in Addis Ababa.",
      audioUrl: "/audio/sample-briefing.wav",
      categorySlug: "national",
      hoursAgo: 48,
    },
  ];
  for (const pod of podcasts) {
    await prisma.podcast.upsert({
      where: { slug: pod.slug },
      update: {
        title: pod.title,
        episodeNumber: pod.episodeNumber,
        showNotes: pod.showNotes,
        audioUrl: pod.audioUrl,
        categoryId: catBySlug[pod.categorySlug]?.id ?? null,
        status: ArticleStatus.PUBLISHED,
        deletedAt: null,
        publishedAt: new Date(now - pod.hoursAgo * hour),
      },
      create: {
        title: pod.title,
        slug: pod.slug,
        episodeNumber: pod.episodeNumber,
        showNotes: pod.showNotes,
        audioUrl: pod.audioUrl,
        categoryId: catBySlug[pod.categorySlug]?.id ?? null,
        language: ContentLanguage.en,
        status: ArticleStatus.PUBLISHED,
        publishedAt: new Date(now - pod.hoursAgo * hour),
      },
    });
  }

  console.log("Unique newsroom content and 1-to-1 unique images successfully seeded!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
