"use strict";

/**
 * Adds users.status. This migration is already recorded as applied in the
 * live database (it was run from a file that never reached the repo), so the
 * up() is written to be safe to run on a database that already has the column.
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    const columns = await queryInterface.describeTable("users");

    if (columns.status) return;

    await queryInterface.addColumn("users", "status", {
      type: Sequelize.ENUM("active", "suspended"),
      allowNull: false,
      defaultValue: "active",
    });
  },

  async down(queryInterface) {
    const columns = await queryInterface.describeTable("users");

    if (!columns.status) return;

    await queryInterface.removeColumn("users", "status");
    // MySQL keeps the ENUM inside the column, nothing else to drop.
  },
};
