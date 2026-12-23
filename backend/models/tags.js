"use strict";

export default (sequelize, DataTypes) => {
  const tags = sequelize.define(
    "tags",
    {
      name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: { msg: "name must be unique" },
        validate: {
          notNull: { msg: "name is required" },
          notEmpty: { msg: "name can't be empty" },
        },
      },
      // Topic group: "tech" | "learning" | "life" | "ideas"; null = Other.
      groupName: {
        type: DataTypes.STRING(20),
        allowNull: true,
        validate: { isIn: [["tech", "learning", "life", "ideas"]] },
      },
      // Pinned by an admin (max 6): shown first in the tag picker and Browse by topic.
      featured: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      slug: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: { msg: "slug must be unique" },
        validate: {
          notNull: { msg: "slug is required" },
          notEmpty: { msg: "slug can't be empty" },
        },
      },
    },
    {
      modelName: "tags",
    }
  );

  tags.associate = (models) => {
    tags.belongsToMany(models.blog, {
      through: "blogTags",
      as: "blogs",
      foreignKey: "tagId",
      otherKey: "blogId",
    });
  };

  return tags;
};
