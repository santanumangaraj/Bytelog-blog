"use strict";

/**
 * Email verification + author review:
 * - users.emailVerified / emailVerifyToken / emailVerifyExpires
 * - users.trustedAuthor: posts go live without admin approval
 * - blogs.status gains "pending" (waiting for admin approval)
 *
 * Existing users are marked verified (they signed up before verification
 * existed), and admins plus anyone who already has a published blog are
 * marked trusted, so turning the new settings on locks nobody out.
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("users", "emailVerified", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await queryInterface.addColumn("users", "emailVerifyToken", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("users", "emailVerifyExpires", {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn("users", "trustedAuthor", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });

    await queryInterface.sequelize.query("UPDATE users SET emailVerified = true");
    await queryInterface.sequelize.query(
      `UPDATE users SET trustedAuthor = true
       WHERE role = 'ADMIN'
          OR id IN (SELECT author FROM (SELECT DISTINCT author FROM blogs WHERE status = 'published') AS published_authors)`
    );

    await queryInterface.changeColumn("blogs", "status", {
      type: Sequelize.ENUM("draft", "pending", "published", "archived"),
      defaultValue: "draft",
    });
  },

  async down(queryInterface, Sequelize) {
    // "pending" posts go back to draft before the value is removed.
    await queryInterface.sequelize.query("UPDATE blogs SET status = 'draft' WHERE status = 'pending'");
    await queryInterface.changeColumn("blogs", "status", {
      type: Sequelize.ENUM("draft", "published", "archived"),
      defaultValue: "draft",
    });

    await queryInterface.removeColumn("users", "trustedAuthor");
    await queryInterface.removeColumn("users", "emailVerifyExpires");
    await queryInterface.removeColumn("users", "emailVerifyToken");
    await queryInterface.removeColumn("users", "emailVerified");
  },
};
