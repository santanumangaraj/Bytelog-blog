import "dotenv/config";
import db from "../models/index.js";
import { createTag, findOneTag } from "../repository/tags.repository.js";
import { createUniqueTagSlug } from "../utils/slug.utils.js";

const { sequelize } = db;

// Tags are a fixed, admin-curated list — users pick from these, they never
// type in new ones (see tags.service.js#attachTagsToBlog). Add/remove
// categories here and re-run this script to update the set.
// Admins can also manage tags from Admin → Tags (same starter set there).
const GROUPED_TAGS = {
    tech: ["Technology", "Programming", "React", "Design", "JavaScript", "TypeScript", "Node.js", "Python", "CSS", "Databases", "DevOps", "Cloud", "APIs", "Security", "AI & ML", "Mobile", "Open Source", "Web Development"],
    learning: ["Career", "Tutorials", "Beginners", "Productivity", "Freelancing", "Startups", "Interviews"],
    life: ["Personal", "Lifestyle", "Travel", "Food", "Health & Fitness", "Books", "Movies & TV", "Music", "Photography", "Sports", "Gaming"],
    ideas: ["Business", "Finance", "Education", "Science", "Opinion", "News"],
};

const run = async () => {
    await sequelize.authenticate();
    console.log("✅ Database connected");

    for (const [groupName, name] of Object.entries(GROUPED_TAGS).flatMap(([g, names]) => names.map((n) => [g, n]))) {
        const existing = await findOneTag({ name });

        if (existing) {
            console.log(`↷  Found tag: ${name}`);
            continue;
        }

        const slug = await createUniqueTagSlug(name);
        await createTag({ name, slug, groupName });
        console.log(`➕ Created tag: ${name} (${slug})`);
    }

    console.log("🌱 Done seeding tags.");
    process.exit(0);
};

run().catch((err) => {
    console.error("❌ Seeding failed:", err);
    process.exit(1);
});
