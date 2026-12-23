"use strict";

/**
 * The starter-set tags were added before tag groups existed, so they landed in
 * "Other". This puts each into its group. Only tags with no group are touched,
 * so a group an admin already chose is never overwritten.
 *
 * @type {import('sequelize-cli').Migration}
 */
const GROUPS = {
  tech: ["JavaScript", "TypeScript", "Node.js", "Python", "CSS", "Databases", "DevOps", "Cloud", "APIs", "Security", "AI & ML", "Mobile", "Open Source", "Web Development"],
  learning: ["Tutorials", "Beginners", "Productivity", "Freelancing", "Startups", "Interviews"],
  life: ["Lifestyle", "Travel", "Food", "Health & Fitness", "Books", "Movies & TV", "Music", "Photography", "Sports", "Gaming"],
  ideas: ["Business", "Finance", "Education", "Science", "Opinion", "News"],
};

export default {
  async up(queryInterface) {
    for (const [group, names] of Object.entries(GROUPS)) {
      await queryInterface.sequelize.query("UPDATE tags SET groupName = :group WHERE groupName IS NULL AND name IN (:names)", {
        replacements: { group, names },
      });
    }
  },

  // Nothing to undo: groups are just labels, and admins may have changed them since.
  async down() {},
};
