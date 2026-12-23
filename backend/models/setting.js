"use strict";

export default (sequelize, DataTypes) => {
  const setting = sequelize.define(
    "setting",
    {
      section: {
        type: DataTypes.STRING(50),
        primaryKey: true,
      },
      value: {
        type: DataTypes.JSON,
        allowNull: false,
      },
    },
    {
      modelName: "setting",
      tableName: "settings",
    }
  );

  return setting;
};
