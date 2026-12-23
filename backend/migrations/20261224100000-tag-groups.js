"use strict";

/**
 * tags.groupName: which topic group a tag belongs to (tech, learning, life,
 * ideas), used to show tags in groups in the editor, the Blogs page and
 * Admin → Tags. Null means "Other". The six original tags get a group.
 *
 * @type {import('sequelize-cli').Migration}
 */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("tags", "groupName", {
      type: Sequelize.STRING(20),
      allowNull: true,
    });
    await queryInterface.sequelize.query(
      "UPDATE tags SET groupName = 'tech' WHERE name IN ('Technology', 'Programming', 'React', 'Design')"
    );
    await queryInterface.sequelize.query("UPDATE tags SET groupName = 'learning' WHERE name = 'Career'");
    await queryInterface.sequelize.query("UPDATE tags SET groupName = 'life' WHERE name = 'Personal'");
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("tags", "groupName");
  },
};
