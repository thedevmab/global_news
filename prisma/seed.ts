import {
  ArticleStatus,
  ContentLanguage,
  PrismaClient,
  Role,
  UserStatus,
  AdSlotKey,
} from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const DEFAULT_CATEGORIES = [
  { nameEn: "Politics", nameAm: "ፖለቲካ", slug: "politics", color: "#10213A", sortOrder: 1 },
  { nameEn: "Business", nameAm: "ቢዝነስ", slug: "business", color: "#2B6CB0", sortOrder: 2 },
  { nameEn: "Technology", nameAm: "ቴክኖሎጂ", slug: "technology", color: "#2C7A7B", sortOrder: 3 },
  { nameEn: "Sports", nameAm: "ስፖርት", slug: "sports", color: "#C05621", sortOrder: 4 },
  { nameEn: "Entertainment", nameAm: "መዝናኛ", slug: "entertainment", color: "#805AD5", sortOrder: 5 },
  { nameEn: "World", nameAm: "ዓለም", slug: "world", color: "#E63946", sortOrder: 6 },
  { nameEn: "National", nameAm: "ብሔራዊ", slug: "national", color: "#1A365D", sortOrder: 7 },
];

const STATIC_PAGES = [
  { slug: "about", title: "About Global Voice Network" },
  { slug: "privacy", title: "Privacy Policy" },
  { slug: "terms", title: "Terms and Conditions" },
  { slug: "advertise", title: "Advertise with GVN" },
  { slug: "contact", title: "Contact" },
];

const emptyDoc = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text: "Content coming soon." }],
    },
  ],
};

function articleDoc(paragraphs: string[]) {
  return {
    type: "doc",
    content: paragraphs.map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  };
}

async function ensureSuperAdmin() {
  const existingSuper = await prisma.user.findFirst({
    where: { role: Role.SUPER_ADMIN, deletedAt: null },
    include: { authorProfile: true },
  });
  if (existingSuper) {
    if (!existingSuper.authorProfile) {
      await prisma.authorProfile.create({
        data: {
          userId: existingSuper.id,
          displayName: existingSuper.name,
          username: "gvn-admin",
          bio: "Platform administrator",
          isPublic: false,
        },
      });
      return prisma.user.findFirstOrThrow({
        where: { id: existingSuper.id },
        include: { authorProfile: true },
      });
    }
    return existingSuper;
  }

  const email = process.env.INITIAL_ADMIN_EMAIL?.trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const name = process.env.INITIAL_ADMIN_NAME || "GVN Super Admin";

  // Never invent a default production password.
  if (!email || !password) {
    console.warn(
      "Seed: no Super Admin found and INITIAL_ADMIN_EMAIL/PASSWORD are unset. Skipping admin bootstrap (use npm run setup:admin).",
    );
    return null;
  }

  const emailNormalized = email.toLowerCase();
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  return prisma.user.create({
    data: {
      email,
      emailNormalized,
      passwordHash,
      name,
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      authorProfile: {
        create: {
          displayName: name,
          username: "gvn-admin",
          bio: "Platform administrator",
          isPublic: false,
        },
      },
    },
    include: { authorProfile: true },
  });
}

async function ensureStarterArticles(
  admin: NonNullable<Awaited<ReturnType<typeof ensureSuperAdmin>>>,
) {
  const publishedCount = await prisma.article.count({
    where: { status: ArticleStatus.PUBLISHED, deletedAt: null },
  });
  if (publishedCount > 0) {
    console.log(`Seed: ${publishedCount} published articles already present.`);
    return;
  }

  const bySlug = Object.fromEntries(
    (
      await prisma.category.findMany({
        where: { parentId: null, isActive: true },
      })
    ).map((c) => [c.slug, c]),
  );

  const stories = [
    {
      slug: "ethiopia-municipal-digital-land-registry",
      language: ContentLanguage.en,
      category: "politics",
      headline:
        "Ethiopia rolls out biometric municipal land registry across twelve regional capitals",
      summary:
        "Twelve regional cities have activated linked geospatial parcel registries that verify title deeds within minutes and curb overlapping land claims.",
      paragraphs: [
        "Municipal urban planning authorities launched an interconnected digital cadastre across twelve regional capitals, replacing paper deed books with high-precision GPS parcel surveys.",
        "Housing finance officials said commercial lenders can now confirm collateral validity within an hour.",
      ],
      daysAgo: 0,
      featured: true,
      breaking: true,
    },
    {
      slug: "hawassa-geothermal-steam-industrial-park",
      language: ContentLanguage.en,
      category: "business",
      headline:
        "Rift Valley geothermal plant feeds clean industrial steam to Hawassa textile exporters",
      summary:
        "Textile and garment factories in Hawassa have begun tapping direct Rift Valley geothermal steam, slashing factory energy costs.",
      paragraphs: [
        "Engineers completed an insulated pipeline linking Rift Valley geothermal wellheads directly to garment dyeing facilities in Hawassa.",
        "Participating manufacturers reported a 34 percent drop in thermal energy expenses during initial commercial runs.",
      ],
      daysAgo: 0,
    },
    {
      slug: "entoto-observatory-earth-imaging-cubesat",
      language: ContentLanguage.en,
      category: "technology",
      headline:
        "Entoto space engineers calibrate new multispectral Earth-observation CubeSat for crop mapping",
      summary:
        "Aerospace researchers atop Mount Entoto completed optical calibration on a 6U multispectral CubeSat built for precision agriculture.",
      paragraphs: [
        "Inside an ISO-certified cleanroom at the Entoto Space Science complex, Ethiopian aerospace engineers finalized lens alignment on an imaging CubeSat.",
        "Open telemetry feeds will be shared with regional universities and watershed restoration teams.",
      ],
      daysAgo: 1,
    },
    {
      slug: "ethiopian-cycling-tour-simien-climb",
      language: ContentLanguage.en,
      category: "sports",
      headline:
        "High-altitude Tour of the Highlands draws international pro peloton to Gondar and Lalibela",
      summary:
        "Fourteen continental and national cycling squads tackle mountain passes between Gondar, Debark, and Lalibela.",
      paragraphs: [
        "Cheering crowds lined cobblestone climbs as the six-stage Tour of the Highlands flagged off across northern Ethiopia.",
        "Summit finishes above 3,100 meters tested international and domestic climbing specialists.",
      ],
      daysAgo: 1,
    },
    {
      slug: "harar-jugol-ceramic-art-biennale",
      language: ContentLanguage.en,
      category: "entertainment",
      headline:
        "Harar Jugol hosts debut Contemporary Craft and Textile Biennale inside historic stone courtyards",
      summary:
        "Weavers, natural indigo dyers, and ceramicists transform centuries-old walled alleys into open-air gallery installations.",
      paragraphs: [
        "Artisans and contemporary designers gathered inside Harar's UNESCO-listed walled city for the inaugural Craft and Textile Biennale.",
        "Curators emphasized direct collaboration between master weavers and young industrial designers.",
      ],
      daysAgo: 2,
    },
    {
      slug: "indian-ocean-subsea-cable-horn-landing",
      language: ContentLanguage.en,
      category: "world",
      headline:
        "New 14,000-kilometer subsea fiber cable boosts East African cloud and banking bandwidth",
      summary:
        "Cable-laying vessels complete coastal landings linking Red Sea and Indian Ocean terrestrial fiber rings to inland data hubs.",
      paragraphs: [
        "Specialized marine cable ships completed deep-water splicing on a high-capacity 14,000-kilometer submarine fiber system.",
        "Redundant terrestrial backhaul routes cut international cloud round-trip latency across East Africa.",
      ],
      daysAgo: 2,
    },
    {
      slug: "gondar-historic-palace-laser-restoration",
      language: ContentLanguage.en,
      category: "national",
      headline:
        "3D LiDAR preservation team completes structural conservation of Gondar's Fasil Ghebbi castles",
      summary:
        "Millimeter-accurate laser scans guide traditional lime-mortar restoration across the 17th-century royal basalt enclosure.",
      paragraphs: [
        "Heritage engineers and master masons wrapped up structural stabilization across the palaces of Fasil Ghebbi in Gondar.",
        "Tripod-mounted 3D LiDAR scanners helped conservationists match breathable lime mortar to original volcanic basalt.",
      ],
      daysAgo: 3,
    },
  ];

  const now = Date.now();
  for (const story of stories) {
    const category = bySlug[story.category];
    if (!category) continue;

    const publishedAt = new Date(now - story.daysAgo * 24 * 60 * 60 * 1000);
    await prisma.article.upsert({
      where: {
        slug_language: { slug: story.slug, language: story.language },
      },
      update: {},
      create: {
        slug: story.slug,
        headline: story.headline,
        summary: story.summary.slice(0, 300),
        body: articleDoc(story.paragraphs),
        status: ArticleStatus.PUBLISHED,
        language: story.language,
        categoryId: category.id,
        authorId: admin.id,
        authorProfileId: admin.authorProfile?.id,
        seoTitle: story.headline.slice(0, 70),
        seoDescription: story.summary.slice(0, 160),
        isFeatured: Boolean(story.featured),
        isBreaking: Boolean(story.breaking),
        breakingExpiresAt: story.breaking
          ? new Date(now + 3 * 24 * 60 * 60 * 1000)
          : null,
        publishedAt,
        readingTimeMinutes: Math.max(
          1,
          Math.ceil(story.paragraphs.join(" ").split(/\s+/).length / 200),
        ),
      },
    });
  }

  console.log(`Seed: created ${stories.length} starter published articles.`);
}

async function main() {
  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        nameEn: cat.nameEn,
        nameAm: cat.nameAm,
        color: cat.color,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
  }

  const categories = await prisma.category.findMany({
    where: { parentId: null, isActive: true },
    orderBy: { sortOrder: "asc" },
    take: 4,
  });
  await prisma.homepageCategory.deleteMany();
  for (let i = 0; i < categories.length; i++) {
    await prisma.homepageCategory.create({
      data: { categoryId: categories[i].id, position: i + 1 },
    });
  }

  const breakingCount = await prisma.breakingNewsItem.count();
  if (breakingCount === 0) {
    const breakingArticles = await prisma.article.findMany({
      where: { status: ArticleStatus.PUBLISHED, isBreaking: true },
      orderBy: { publishedAt: "desc" },
      select: { id: true },
      take: 5,
    });
    for (let i = 0; i < breakingArticles.length; i++) {
      await prisma.breakingNewsItem.create({
        data: {
          articleId: breakingArticles[i].id,
          position: i,
          isActive: true,
        },
      });
    }
  }

  for (const key of Object.values(AdSlotKey)) {
    await prisma.adSlot.upsert({
      where: { key },
      update: {},
      create: {
        key,
        name: key.replace("_", " "),
        description: `${key} advertisement slot`,
      },
    });
  }

  for (const page of STATIC_PAGES) {
    await prisma.staticPage.upsert({
      where: { slug: page.slug },
      update: {},
      create: {
        slug: page.slug,
        title: page.title,
        body: emptyDoc,
        published: true,
        seoTitle: page.title,
      },
    });
  }

  await prisma.siteSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      data: {
        siteName: "Global Voice Network",
        tagline: "Independent international news",
        contactEmail: "contact@example.com",
        phone: "",
        address: "",
        socialLinks: {
          facebook: "",
          x: "",
          youtube: "",
          telegram: "",
          linkedin: "",
        },
        seoTitleTemplate: "%s | Global Voice Network",
        defaultOgImage: "/brand/gvn-logo-navy.jpg",
        googleAnalyticsId: "",
        searchConsoleVerification: "",
        maintenanceMode: false,
        logoPath: "/brand/gvn-logo-navy.jpg",
        faviconPath: "/brand/gvn-logo-navy.jpg",
      },
    },
  });

  const navItems = [
    { labelEn: "Home", labelAm: "መነሻ", href: "/", location: "header", sortOrder: 0 },
    { labelEn: "Videos", labelAm: "ቪዲዮ", href: "/videos", location: "header", sortOrder: 90 },
    { labelEn: "Podcasts", labelAm: "ፖድካስት", href: "/podcasts", location: "header", sortOrder: 91 },
    { labelEn: "About", labelAm: "ስለ እኛ", href: "/about", location: "footer", sortOrder: 1 },
    { labelEn: "Contact", labelAm: "አግኙን", href: "/contact", location: "footer", sortOrder: 2 },
    { labelEn: "Privacy", labelAm: "ግላዊነት", href: "/page/privacy", location: "footer", sortOrder: 3 },
    { labelEn: "Terms", labelAm: "ውሎች", href: "/page/terms", location: "footer", sortOrder: 4 },
    { labelEn: "Advertise", labelAm: "ማስታወቂያ", href: "/page/advertise", location: "footer", sortOrder: 5 },
  ];

  for (const item of navItems) {
    const existing = await prisma.navigationItem.findFirst({
      where: { href: item.href, location: item.location },
    });
    if (!existing) {
      await prisma.navigationItem.create({ data: item });
    }
  }

  const admin = await ensureSuperAdmin();
  if (admin) {
    await ensureStarterArticles(admin);
  }

  console.log(
    "Seed completed: categories, settings, ad slots, pages, navigation, admin (if configured), starter articles.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
