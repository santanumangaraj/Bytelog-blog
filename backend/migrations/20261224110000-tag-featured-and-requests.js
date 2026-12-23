"use strict";

/**
 * tags.featured: up to 6 tags an admin pins; they show first in the editor's
 * tag picker and in "Browse by topic".
 * tagRequests: a writer asks for a tag that doesn't exist yet; an admin
 * approves (the tag is created) or rejects it in Admin → Tags.
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("tags", "featured", {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });

    await queryInterface.createTable("tagRequests", {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER },
      name: { type: Sequelize.STRING(30), allowNull: false },
      groupName: { type: Sequelize.STRING(20), allowNull: true },
      requestedBy: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      status: {
        type: Sequelize.ENUM("pending", "approved", "rejected"),
        allowNull: false,
        defaultValue: "pending",
      },
      reviewedBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      reviewedAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE },
    });
    await queryInterface.addIndex("tagRequests", ["status", "requestedBy"], { name: "tag_requests_status_user" });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("tagRequests");
    await queryInterface.removeColumn("tags", "featured");
  },
};
