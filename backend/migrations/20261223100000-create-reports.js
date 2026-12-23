"use strict";

/**
 * Reader reports on a blog or a user, reviewed in the admin panel.
 * targetId is not a foreign key because it points at either table; a
 * deleted target simply shows as "deleted" in the admin list.
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("reports", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      targetType: {
        type: Sequelize.ENUM("blog", "user"),
        allowNull: false,
      },
      targetId: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      reportedBy: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      reason: {
        type: Sequelize.ENUM("spam", "harassment", "inappropriate", "misinformation", "copyright", "other"),
        allowNull: false,
      },
      details: {
        type: Sequelize.STRING(1000),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM("pending", "resolved", "dismissed"),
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
      reviewedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });

    // One report per reader per target, so one person can't pile up reports.
    await queryInterface.addIndex("reports", ["reportedBy", "targetType", "targetId"], {
      unique: true,
      name: "reports_reporter_target_unique",
    });
    await queryInterface.addIndex("reports", ["targetType", "targetId", "status"], {
      name: "reports_target_status",
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("reports");
  },
};
