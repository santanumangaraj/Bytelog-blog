"use strict";

export default (sequelize, DataTypes) => {
  const tagRequest = sequelize.define(
    "tagRequest",
    {
      name: { type: DataTypes.STRING(30), allowNull: false },
      groupName: { type: DataTypes.STRING(20) },
      requestedBy: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.ENUM("pending", "approved", "rejected"),
        allowNull: false,
        defaultValue: "pending",
      },
      reviewedBy: { type: DataTypes.INTEGER },
      reviewedAt: { type: DataTypes.DATE },
    },
    { modelName: "tagRequest", tableName: "tagRequests" }
  );

  tagRequest.associate = (models) => {
    tagRequest.belongsTo(models.user, { foreignKey: "requestedBy", as: "requester" });
  };

  return tagRequest;
};
