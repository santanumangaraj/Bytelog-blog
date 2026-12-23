"use strict";

/**
 * Admin settings, one row per section ("general", "security", ...), the
 * values stored as JSON. A missing row means "use the defaults in
 * services/settings.service.js".
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("settings", {
      section: {
        type: Sequelize.STRING(50),
        allowNull: false,
        primaryKey: true,
      },
      value: {
        type: Sequelize.JSON,
        allowNull: false,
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable("settings");
  },
};
