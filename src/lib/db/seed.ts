import { db, createJobTitle } from "./index";

const JOB_TITLES = [
  // CEO (5 titles)
  { title: "Brand President", persona: "CEO" },
  { title: "CEO", persona: "CEO" },
  { title: "Chief Executive Officer", persona: "CEO" },
  { title: "Co-founder", persona: "CEO" },
  { title: "Founder", persona: "CEO" },

  // CMO/Head of Marketing (8 titles)
  { title: "CMO", persona: "CMO" },
  { title: "Chief Marketing Officer", persona: "CMO" },
  { title: "Director of Marketing", persona: "CMO" },
  { title: "Head of Growth", persona: "CMO" },
  { title: "Head of Marketing", persona: "CMO" },
  { title: "Marketing Director", persona: "CMO" },
  { title: "VP Marketing", persona: "CMO" },
  { title: "VP of Marketing", persona: "CMO" },

  // Marketing Ops (8 titles)
  { title: "Demand Generation Manager", persona: "Marketing Ops" },
  { title: "Digital Marketing Manager", persona: "Marketing Ops" },
  { title: "Field Marketing Manager", persona: "Marketing Ops" },
  { title: "Franchise Marketing Coordinator", persona: "Marketing Ops" },
  { title: "Growth Lead", persona: "Marketing Ops" },
  { title: "Local Marketing Coordinator", persona: "Marketing Ops" },
  { title: "Marketing Operations Manager", persona: "Marketing Ops" },
  { title: "Performance Marketing Manager", persona: "Marketing Ops" },

  // Franchise Ops (8 titles)
  { title: "Chief Operating Officer", persona: "Franchise Ops" },
  { title: "COO", persona: "Franchise Ops" },
  { title: "Director of Operations", persona: "Franchise Ops" },
  { title: "Franchise Business Coach", persona: "Franchise Ops" },
  { title: "Franchise Business Consultant", persona: "Franchise Ops" },
  { title: "Franchise Success Manager", persona: "Franchise Ops" },
  { title: "VP Franchise Operations", persona: "Franchise Ops" },
  { title: "VP Operations", persona: "Franchise Ops" },
];

export function seedJobTitles() {
  console.log("Seeding preset job titles...");

  // Use INSERT OR IGNORE to avoid duplicates
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO preset_job_titles (title, persona, is_default)
    VALUES (?, ?, 1)
  `);

  const insert = db.transaction((titles: typeof JOB_TITLES) => {
    for (const { title, persona } of titles) {
      stmt.run(title, persona);
    }
  });

  insert(JOB_TITLES);
  console.log(`✅ Seeded ${JOB_TITLES.length} job titles`);
}

// Run seeding if executed directly
if (require.main === module) {
  seedJobTitles();
}
